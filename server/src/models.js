import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ['customer', 'admin', 'delivery'], default: 'customer' },
  phone: { type: String, trim: true, maxlength: 20 },
  emailVerified: { type: Boolean, default: false },
  refreshTokenHash: { type: String, select: false },
  loyalty: {
    tier: { type: String, enum: ['Bronze', 'Silver', 'Gold'], default: 'Bronze' },
    points: { type: Number, default: 0, min: 0 }
  },
  addresses: [{ label: { type: String, trim: true }, street: { type: String, trim: true }, city: { type: String, trim: true }, pincode: { type: String, trim: true }, isDefault: { type: Boolean, default: false } }],
  favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }]
}, { timestamps: true })

userSchema.pre('save', async function hashPassword() {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12)
})
userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.password)
}

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  icon: { type: String, default: '🍱' },
  description: { type: String, trim: true, maxlength: 300 }
}, { timestamps: true })

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  price: { type: Number, required: true, min: 1 },
  image: { type: String, required: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  rating: { type: Number, min: 0, max: 5, default: 0 },
  reviewsCount: { type: Number, min: 0, default: 0 },
  vegetarian: { type: Boolean, default: false },
  vegan: { type: Boolean, default: false },
  glutenFree: { type: Boolean, default: false },
  containsNuts: { type: Boolean, default: false },
  spiceLevel: { type: String, enum: ['None', 'Mild', 'Medium', 'Hot'], default: 'Mild' },
  ingredients: [{ type: String, trim: true }],
  allergens: [{ type: String, trim: true }],
  nutrition: { calories: Number, protein: Number, carbs: Number, fat: Number },
  images: [{ type: String, trim: true }],
  stock: { type: Number, default: 100, min: 0 },
  preparationTime: { type: Number, default: 25, min: 5, max: 180 },
  addOns: [{ name: String, price: { type: Number, min: 0, default: 0 } }],
  sizes: [{ name: String, multiplier: { type: Number, min: 1, default: 1 } }],
  available: { type: Boolean, default: true },
  featured: { type: Boolean, default: false }
}, { timestamps: true })
productSchema.index({ name: 'text', description: 'text' })

const cartSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  items: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, quantity: { type: Number, min: 1, max: 50, default: 1 } }]
}, { timestamps: true })

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, name: { type: String, required: true }, price: { type: Number, required: true, min: 1 }, quantity: { type: Number, required: true, min: 1, max: 50 }, customization: { type: mongoose.Schema.Types.Mixed, default: {} } }],
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  deliveryFee: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  deliveryAddress: {
    name: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, match: /^\d{6}$/ },
    note: { type: String, trim: true, maxlength: 300 }
  },
  phone: { type: String, required: true, trim: true, maxlength: 20 },
  paymentMethod: { type: String, enum: ['cod', 'upi', 'card'], default: 'cod' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
  status: { type: String, enum: ['Confirmed', 'Preparing', 'Out for delivery', 'Delivered', 'Cancelled'], default: 'Confirmed' },
  deliveryPartner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  deliverySlot: {
    mode: { type: String, enum: ['instant', 'scheduled'], default: 'instant' },
    date: Date,
    start: String,
    end: String
  }
}, { timestamps: true })

const reviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 1000 }
}, { timestamps: true })
reviewSchema.index({ user: 1, product: 1 }, { unique: true })

const addressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  label: { type: String, required: true, trim: true, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  street: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  pincode: { type: String, required: true, match: /^\d{6}$/ },
  phone: { type: String, required: true, trim: true, maxlength: 20 },
  isDefault: { type: Boolean, default: false }
}, { timestamps: true })

const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ['percentage', 'flat'], required: true },
  value: { type: Number, required: true, min: 1 },
  minimumOrder: { type: Number, default: 0, min: 0 },
  maximumDiscount: { type: Number, default: null, min: 0 },
  firstOrderOnly: { type: Boolean, default: false },
  usageLimit: { type: Number, default: null, min: 1 },
  usedCount: { type: Number, default: 0, min: 0 },
  startsAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  active: { type: Boolean, default: true }
}, { timestamps: true })

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  type: { type: String, enum: ['order', 'offer', 'loyalty', 'system'], default: 'system' },
  read: { type: Boolean, default: false },
  link: { type: String, trim: true }
}, { timestamps: true })
notificationSchema.index({ user: 1, createdAt: -1 })

const loyaltyTransactionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['earned', 'redeemed', 'expired', 'adjustment'], required: true },
  points: { type: Number, required: true },
  description: { type: String, required: true, trim: true, maxlength: 300 },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null }
}, { timestamps: true })

const paymentSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  provider: { type: String, enum: ['razorpay', 'cod'], required: true },
  providerPaymentId: { type: String, trim: true, default: null },
  providerOrderId: { type: String, trim: true, default: null },
  signature: { type: String, trim: true, default: null },
  amount: { type: Number, required: true, min: 1 },
  currency: { type: String, default: 'INR' },
  status: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created' },
  webhookEventId: { type: String, trim: true, default: null }
}, { timestamps: true })
paymentSchema.index({ providerPaymentId: 1 }, { sparse: true, unique: true })

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  action: { type: String, required: true, trim: true, maxlength: 120 },
  entity: { type: String, required: true, trim: true, maxlength: 80 },
  entityId: { type: String, trim: true, default: null },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  ip: { type: String, trim: true }
}, { timestamps: true })

export const User = mongoose.models.User || mongoose.model('User', userSchema)
export const Product = mongoose.models.Product || mongoose.model('Product', productSchema)
export const Category = mongoose.models.Category || mongoose.model('Category', categorySchema)
export const Cart = mongoose.models.Cart || mongoose.model('Cart', cartSchema)
export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema)
export const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema)
export const Address = mongoose.models.Address || mongoose.model('Address', addressSchema)
export const Coupon = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema)
export const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
export const LoyaltyTransaction = mongoose.models.LoyaltyTransaction || mongoose.model('LoyaltyTransaction', loyaltyTransactionSchema)
export const Payment = mongoose.models.Payment || mongoose.model('Payment', paymentSchema)
export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema)
