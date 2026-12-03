import 'dotenv/config'
import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import mongoSanitize from 'express-mongo-sanitize'
import hpp from 'hpp'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import { createServer } from 'node:http'
import { Server as SocketServer } from 'socket.io'
import crypto from 'node:crypto'
import Razorpay from 'razorpay'
import swaggerUi from 'swagger-ui-express'
import { Address, AuditLog, Cart, Category, Coupon, LoyaltyTransaction, Notification, Order, Payment, Product, Review, User } from './models.js'
import { asyncRoute, createToken, requireAdmin, requireAuth, requireDelivery } from './middleware.js'

const requiredEnv = ['MONGODB_URI', 'JWT_SECRET']
for (const name of requiredEnv) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`)
}

const app = express()
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
app.use(cookieParser())
app.use(express.json({ limit: '1mb' }))
app.use(mongoSanitize())
app.use(hpp())

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false })
app.use('/api/auth', authLimiter)

const router = express.Router()
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role })

router.post('/auth/register', asyncRoute(async (req, res) => {
  const { name, email, password } = req.body
  if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ message: 'Name, email, and password are required.' })
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' })
  const existing = await User.exists({ email: email.toLowerCase().trim() })
  if (existing) return res.status(409).json({ message: 'An account with that email already exists.' })
  const user = await User.create({ name, email, password })
  res.status(201).json({ token: createToken(user), user: publicUser(user) })
}))

router.post('/auth/login', asyncRoute(async (req, res) => {
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' })
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password')
  if (!user || !(await user.comparePassword(password))) return res.status(401).json({ message: 'Email or password is incorrect.' })
  res.json({ token: createToken(user), user: publicUser(user) })
}))

router.post('/auth/forgot-password', (req, res) => {
  res.json({ message: 'Password reset delivery is not configured for this installation. Please contact support.' })
})

router.get('/auth/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }))

router.get('/categories', asyncRoute(async (req, res) => {
  res.json({ categories: await Category.find().sort({ name: 1 }) })
}))
router.post('/categories', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const category = await Category.create(req.body)
  res.status(201).json({ category })
}))
router.patch('/categories/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!category) return res.status(404).json({ message: 'Category not found.' })
  res.json({ category })
}))
router.delete('/categories/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  if (await Product.exists({ category: req.params.id })) return res.status(409).json({ message: 'Move or delete this category’s products first.' })
  const category = await Category.findByIdAndDelete(req.params.id)
  if (!category) return res.status(404).json({ message: 'Category not found.' })
  res.status(204).end()
}))

router.get('/products', asyncRoute(async (req, res) => {
  const { category, search, sort = 'featured', page = '1', limit = '40' } = req.query
  const filter = { available: true }
  if (category) filter.category = category
  if (search) filter.$text = { $search: String(search).slice(0, 100) }
  const sortOptions = { price: { price: 1 }, '-price': { price: -1 }, rating: { rating: -1 }, featured: { featured: -1, createdAt: -1 } }
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1)
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 40))
  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort(sortOptions[sort] || sortOptions.featured).skip((safePage - 1) * safeLimit).limit(safeLimit),
    Product.countDocuments(filter)
  ])
  res.json({ products: items, page: safePage, pages: Math.ceil(total / safeLimit), total })
}))
router.get('/products/:id', asyncRoute(async (req, res) => {
  const query = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { slug: req.params.id }
  const product = await Product.findOne(query).populate('category', 'name slug')
  if (!product) return res.status(404).json({ message: 'Product not found.' })
  res.json({ product })
}))
router.post('/products', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const product = await Product.create(req.body)
  res.status(201).json({ product })
}))
router.patch('/products/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!product) return res.status(404).json({ message: 'Product not found.' })
  res.json({ product })
}))
router.delete('/products/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id)
  if (!product) return res.status(404).json({ message: 'Product not found.' })
  res.status(204).end()
}))

router.get('/cart', requireAuth, asyncRoute(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id }).populate('items.product')
  res.json({ cart: cart || { items: [] } })
}))
router.post('/cart/items', requireAuth, asyncRoute(async (req, res) => {
  const { product: productId, quantity = 1 } = req.body
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) return res.status(400).json({ message: 'Quantity must be between 1 and 50.' })
  const productQuery = mongoose.isValidObjectId(productId) ? { _id: productId, available: true } : { slug: productId, available: true }
  const product = await Product.findOne(productQuery)
  if (!product) return res.status(404).json({ message: 'Available product not found.' })
  const cart = await Cart.findOne({ user: req.user.id }) || new Cart({ user: req.user.id, items: [] })
  const existing = cart.items.find((item) => item.product.toString() === product.id)
  if (existing) {
    if (existing.quantity + quantity > 50) return res.status(400).json({ message: 'A dish can’t exceed 50 per order.' })
    existing.quantity += quantity
  } else cart.items.push({ product: product.id, quantity })
  await cart.save()
  res.json({ cart: await cart.populate('items.product') })
}))
router.patch('/cart/items/:productId', requireAuth, asyncRoute(async (req, res) => {
  const { quantity } = req.body
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) return res.status(400).json({ message: 'Quantity must be between 1 and 50.' })
  const cart = await Cart.findOneAndUpdate({ user: req.user.id, 'items.product': req.params.productId }, { $set: { 'items.$.quantity': quantity } }, { new: true }).populate('items.product')
  if (!cart) return res.status(404).json({ message: 'Cart item not found.' })
  res.json({ cart })
}))
router.delete('/cart/items/:productId', requireAuth, asyncRoute(async (req, res) => {
  const cart = await Cart.findOneAndUpdate({ user: req.user.id }, { $pull: { items: { product: req.params.productId } } }, { new: true }).populate('items.product')
  res.json({ cart: cart || { items: [] } })
}))
router.delete('/cart', requireAuth, asyncRoute(async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user.id }, { $set: { items: [] } })
  res.json({ cart: { items: [] } })
}))

router.post('/orders', requireAuth, asyncRoute(async (req, res) => {
  const { items, deliveryAddress, phone, paymentMethod = 'cod', couponCode, deliverySlot } = req.body
  if (!Array.isArray(items) || items.length === 0 || items.length > 30) return res.status(400).json({ message: 'Choose between 1 and 30 dishes to order.' })
  const normalized = []
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) return res.status(400).json({ message: 'Each quantity must be between 1 and 50.' })
    const productQuery = mongoose.isValidObjectId(item.product)
      ? { _id: item.product, available: true }
      : { slug: item.product, available: true }
    const product = await Product.findOne(productQuery)
    if (!product) return res.status(400).json({ message: 'A dish in your order is no longer available.' })
    const customization = item.customization && typeof item.customization === 'object' ? item.customization : {}
    let customizedPrice = product.price
    if (customization.size === 'Large') customizedPrice += 120
    if (Array.isArray(customization.addOns)) {
      for (const addOn of customization.addOns) {
        if (['Extra wasabi', 'Extra ginger', 'Soy sauce'].includes(addOn.name)) {
          customizedPrice += addOn.name === 'Extra wasabi' ? 30 : addOn.name === 'Extra ginger' ? 25 : 20
        }
      }
    }
    normalized.push({ product: product.id, name: product.name, price: customizedPrice, quantity: item.quantity, customization })
  }
  const subtotal = normalized.reduce((sum, item) => sum + item.price * item.quantity, 0)
  let discount = 0
  if (couponCode) {
    const coupon = await Coupon.findOne({ code: String(couponCode).toUpperCase(), active: true })
    if (!coupon) return res.status(400).json({ message: 'That welcome code is not valid.' })
    if (coupon.firstOrderOnly && await Order.exists({ user: req.user.id })) return res.status(409).json({ message: 'This coupon is available for your first order only.' })
    if (coupon.expiresAt < new Date() || coupon.startsAt > new Date()) return res.status(400).json({ message: 'This coupon is not currently valid.' })
    if (subtotal < coupon.minimumOrder) return res.status(400).json({ message: `Add ${coupon.minimumOrder - subtotal} more to use this coupon.` })
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return res.status(400).json({ message: 'This coupon has reached its usage limit.' })
    discount = coupon.type === 'percentage' ? Math.round(subtotal * coupon.value / 100) : coupon.value
    if (coupon.maximumDiscount) discount = Math.min(discount, coupon.maximumDiscount)
    discount = Math.min(discount, subtotal)
    coupon.usedCount += 1
    await coupon.save()
  }
  const deliveryFee = subtotal >= 999 ? 0 : 49
  const order = await Order.create({ user: req.user.id, items: normalized, subtotal, discount, deliveryFee, total: subtotal - discount + deliveryFee, deliveryAddress, phone, paymentMethod, deliverySlot })
  await Cart.findOneAndUpdate({ user: req.user.id }, { $set: { items: [] } })
  const earnedPoints = Math.floor(order.total / 100)
  await User.findByIdAndUpdate(req.user.id, {
    $inc: { 'loyalty.points': earnedPoints },
    $set: { 'loyalty.tier': earnedPoints >= 300 ? 'Gold' : earnedPoints >= 100 ? 'Silver' : 'Bronze' }
  })
  await LoyaltyTransaction.create({ user: req.user.id, type: 'earned', points: earnedPoints, description: `Earned from order ${order.id}`, order: order.id })
  await Notification.create({ user: req.user.id, title: 'Your Sakura order is confirmed', message: `Order ${order.id} is in the kitchen.`, type: 'order', link: `/order-confirmed/${order.id}` })
  res.status(201).json({ order })
}))
router.get('/orders', requireAuth, asyncRoute(async (req, res) => {
  const orders = await Order.find({ user: req.user.id }).sort({ createdAt: -1 }).populate('items.product', 'name image')
  res.json({ orders })
}))
router.get('/orders/all', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const orders = await Order.find().sort({ createdAt: -1 }).limit(200).populate('user', 'name email')
  res.json({ orders })
}))
router.patch('/orders/:id/status', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const allowed = ['Confirmed', 'Preparing', 'Out for delivery', 'Delivered', 'Cancelled']
  if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Order status is not valid.' })
  const order = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true })
  if (!order) return res.status(404).json({ message: 'Order not found.' })
  res.json({ order })
}))

router.get('/users/me', requireAuth, asyncRoute(async (req, res) => {
  const user = await User.findById(req.user.id).populate('favorites', 'name slug image price rating')
  res.json({ user })
}))
router.patch('/users/me', requireAuth, asyncRoute(async (req, res) => {
  const updates = {}
  for (const key of ['name', 'phone', 'addresses', 'favorites']) if (req.body[key] !== undefined) updates[key] = req.body[key]
  const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true }).populate('favorites', 'name slug image price rating')
  res.json({ user })
}))
router.get('/users', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 }).limit(200)
  res.json({ users })
}))
router.patch('/users/:id/role', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  if (!['customer', 'admin', 'delivery'].includes(req.body.role)) return res.status(400).json({ message: 'Role must be customer, admin, or delivery.' })
  const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true }).select('name email role')
  if (!user) return res.status(404).json({ message: 'User not found.' })
  res.json({ user })
}))

router.get('/products/:productId/reviews', asyncRoute(async (req, res) => {
  const reviews = await Review.find({ product: req.params.productId }).populate('user', 'name').sort({ createdAt: -1 })
  res.json({ reviews })
}))
router.post('/products/:productId/reviews', requireAuth, asyncRoute(async (req, res) => {
  const { rating, comment = '' } = req.body
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Rating must be between 1 and 5.' })
  const product = await Product.findById(req.params.productId)
  if (!product) return res.status(404).json({ message: 'Product not found.' })
  const review = await Review.create({ user: req.user.id, product: product.id, rating, comment })
  const aggregate = await Review.aggregate([{ $match: { product: product._id } }, { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } }])
  await Product.findByIdAndUpdate(product.id, { rating: aggregate[0].average, reviewsCount: aggregate[0].count })
  res.status(201).json({ review: await review.populate('user', 'name') })
}))

router.get('/addresses', requireAuth, asyncRoute(async (req, res) => {
  res.json({ addresses: await Address.find({ user: req.user.id }).sort({ isDefault: -1, createdAt: -1 }) })
}))
router.post('/addresses', requireAuth, asyncRoute(async (req, res) => {
  const address = req.body
  if (!address.name || !address.street || !address.city || !/^\d{6}$/.test(address.pincode) || !address.phone) {
    return res.status(400).json({ message: 'Name, street, city, 6-digit pincode, and phone are required.' })
  }
  if (address.isDefault) await Address.updateMany({ user: req.user.id }, { $set: { isDefault: false } })
  const saved = await Address.create({ ...address, user: req.user.id })
  res.status(201).json({ address: saved })
}))
router.patch('/addresses/:id', requireAuth, asyncRoute(async (req, res) => {
  if (req.body.isDefault) await Address.updateMany({ user: req.user.id }, { $set: { isDefault: false } })
  const address = await Address.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, req.body, { new: true, runValidators: true })
  if (!address) return res.status(404).json({ message: 'Address not found.' })
  res.json({ address })
}))
router.delete('/addresses/:id', requireAuth, asyncRoute(async (req, res) => {
  const address = await Address.findOneAndDelete({ _id: req.params.id, user: req.user.id })
  if (!address) return res.status(404).json({ message: 'Address not found.' })
  res.status(204).end()
}))

router.get('/coupons', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  res.json({ coupons: await Coupon.find().sort({ createdAt: -1 }) })
}))
router.post('/coupons/validate', requireAuth, asyncRoute(async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase()
  const subtotal = Number(req.body.subtotal) || 0
  const coupon = await Coupon.findOne({ code, active: true })
  if (!coupon) return res.status(404).json({ message: 'That coupon code is not available.' })
  if (coupon.startsAt > new Date() || coupon.expiresAt < new Date()) return res.status(400).json({ message: 'This coupon is not currently valid.' })
  if (subtotal < coupon.minimumOrder) return res.status(400).json({ message: `Add ${coupon.minimumOrder - subtotal} more to use this coupon.` })
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return res.status(400).json({ message: 'This coupon has reached its usage limit.' })
  if (coupon.firstOrderOnly && await Order.exists({ user: req.user.id })) return res.status(409).json({ message: 'This coupon is available for your first order only.' })
  const discount = coupon.type === 'percentage'
    ? Math.round(subtotal * coupon.value / 100)
    : coupon.value
  const safeDiscount = coupon.maximumDiscount ? Math.min(discount, coupon.maximumDiscount) : discount
  res.json({ valid: true, code: coupon.code, discount: Math.min(safeDiscount, subtotal), type: coupon.type })
}))
router.post('/coupons', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const coupon = await Coupon.create(req.body)
  res.status(201).json({ coupon })
}))
router.patch('/coupons/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
  if (!coupon) return res.status(404).json({ message: 'Coupon not found.' })
  res.json({ coupon })
}))
router.delete('/coupons/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id)
  if (!coupon) return res.status(404).json({ message: 'Coupon not found.' })
  res.status(204).end()
}))

router.get('/loyalty/me', requireAuth, asyncRoute(async (req, res) => {
  const user = await User.findById(req.user.id).select('loyalty')
  const history = await LoyaltyTransaction.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100)
  res.json({ loyalty: user.loyalty, history })
}))
router.get('/notifications', requireAuth, asyncRoute(async (req, res) => {
  res.json({ notifications: await Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100) })
}))
router.patch('/notifications/:id/read', requireAuth, asyncRoute(async (req, res) => {
  const notification = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, { read: true }, { new: true })
  if (!notification) return res.status(404).json({ message: 'Notification not found.' })
  res.json({ notification })
}))

router.post('/payments/razorpay/order', requireAuth, asyncRoute(async (req, res) => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return res.status(503).json({ message: 'Razorpay is not configured for this installation.' })
  }
  const amount = Math.round(Number(req.body.amount) * 100)
  if (!Number.isFinite(amount) || amount < 100) return res.status(400).json({ message: 'A valid payment amount is required.' })
  const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
  const providerOrder = await razorpay.orders.create({ amount, currency: 'INR', receipt: `sk_${Date.now()}` })
  res.json({ keyId: process.env.RAZORPAY_KEY_ID, providerOrder })
}))
router.post('/payments/razorpay/verify', requireAuth, asyncRoute(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body
  if (!process.env.RAZORPAY_KEY_SECRET) return res.status(503).json({ message: 'Razorpay is not configured.' })
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex')
  if (expected !== razorpay_signature) return res.status(400).json({ message: 'Payment signature verification failed.' })
  const order = await Order.findOneAndUpdate({ _id: orderId, user: req.user.id }, { paymentStatus: 'paid' }, { new: true })
  if (!order) return res.status(404).json({ message: 'Order not found.' })
  await Payment.findOneAndUpdate({ order: order.id }, { provider: 'razorpay', providerOrderId: razorpay_order_id, providerPaymentId: razorpay_payment_id, signature: razorpay_signature, status: 'paid' }, { upsert: true, new: true })
  res.json({ verified: true, order })
}))

router.get('/delivery/orders', requireAuth, requireDelivery, asyncRoute(async (req, res) => {
  const filter = req.user.role === 'delivery' ? { deliveryPartner: req.user.id } : {}
  res.json({ orders: await Order.find(filter).sort({ createdAt: -1 }).limit(200).populate('user', 'name phone') })
}))
router.patch('/delivery/orders/:id/status', requireAuth, requireDelivery, asyncRoute(async (req, res) => {
  if (!['Picked up', 'Out for delivery', 'Delivered'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid delivery status.' })
  const order = await Order.findById(req.params.id)
  if (!order) return res.status(404).json({ message: 'Order not found.' })
  const statusMap = { 'Picked up': 'Preparing', 'Out for delivery': 'Out for delivery', Delivered: 'Delivered' }
  order.status = statusMap[req.body.status]
  await order.save()
  res.json({ order })
}))

router.get('/admin/stats', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const [orders, revenue, customers, productCount] = await Promise.all([
    Order.countDocuments(),
    Order.aggregate([{ $match: { status: { $ne: 'Cancelled' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments()
  ])
  res.json({ orders, revenue: revenue[0]?.total || 0, customers, products: productCount })
}))

const swaggerDocument = {
  openapi: '3.0.3',
  info: { title: 'Sakura Food API', version: '1.0.0', description: 'Authentication, menu, cart, checkout, orders, coupons, loyalty, delivery, and administration.' },
  servers: [{ url: '/api/v1' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/health': { get: { summary: 'Health check', responses: { 200: { description: 'API status' } } } },
    '/auth/register': { post: { summary: 'Register a customer', responses: { 201: { description: 'Account created' } } } },
    '/auth/login': { post: { summary: 'Log in', responses: { 200: { description: 'JWT returned' } } } },
    '/products': { get: { summary: 'List menu products', parameters: [{ in: 'query', name: 'search', schema: { type: 'string' } }, { in: 'query', name: 'category', schema: { type: 'string' } }], responses: { 200: { description: 'Paginated menu' } } } },
    '/cart': { get: { security: [{ bearerAuth: [] }], summary: 'Get cart', responses: { 200: { description: 'Current cart' } } } },
    '/orders': { post: { security: [{ bearerAuth: [] }], summary: 'Place order', responses: { 201: { description: 'Order created' } } } },
    '/coupons/validate': { post: { security: [{ bearerAuth: [] }], summary: 'Validate a coupon', responses: { 200: { description: 'Coupon discount' } } } }
  }
}
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument))
app.get('/api/openapi.json', (req, res) => res.json(swaggerDocument))
app.get('/api/health', (req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))
app.get('/api/v1/health', (req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))
app.use('/api', router)
app.use('/api/v1', router)
app.use((req, res) => res.status(404).json({ message: 'The requested API route was not found.' }))
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.code === 11000) return res.status(409).json({ message: 'A record with that value already exists.' })
  if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: error.message })
  console.error(error)
  res.status(500).json({ message: 'An unexpected server error occurred.' })
})

const port = Number(process.env.PORT) || 5000
await mongoose.connect(process.env.MONGODB_URI)
const httpServer = createServer(app)
export const io = new SocketServer(httpServer, {
  cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', methods: ['GET', 'PATCH', 'POST'] }
})
io.on('connection', (socket) => {
  socket.on('track-order', (orderId) => socket.join(`order:${orderId}`))
  socket.on('delivery-update', ({ orderId, status }) => io.to(`order:${orderId}`).emit('order-status', { orderId, status }))
})
httpServer.listen(port, () => console.log(`Sakura Food API listening on http://localhost:${port}`))
