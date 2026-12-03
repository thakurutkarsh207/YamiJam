import 'dotenv/config'
import mongoose from 'mongoose'
import { categories as seedCategories, products as seedProducts } from '../../client/src/data.js'
import { Category, Coupon, Product, User } from './models.js'

if (!process.env.MONGODB_URI) throw new Error('Missing required environment variable: MONGODB_URI')

await mongoose.connect(process.env.MONGODB_URI)
try {
  const categoryMap = new Map()
  for (const category of seedCategories) {
    const name = category.name
    const saved = await Category.findOneAndUpdate(
      { slug: name.toLowerCase().replace(/\s+/g, '-') },
      { name, slug: name.toLowerCase().replace(/\s+/g, '-'), icon: category.icon },
      { new: true, upsert: true, runValidators: true }
    )
    categoryMap.set(category.name, saved.id)
  }
  for (const item of seedProducts) {
    const categoryName = item.category === 'Desserts' ? 'Japanese Desserts' : item.category === 'Matcha' ? 'Matcha Drinks' : item.category
    await Product.findOneAndUpdate(
      { slug: item.id },
      {
        name: item.name, slug: item.id, description: item.description, price: item.price,
        image: item.image, category: categoryMap.get(categoryName), rating: item.rating,
        reviewsCount: item.reviews, vegetarian: item.vegetarian, ingredients: item.tags,
        featured: Boolean(item.popular), available: true
      },
      { upsert: true, runValidators: true, new: true }
    )
  }
  const coupons = [
    { code: 'SAKURA15', name: 'Sakura Welcome', type: 'percentage', value: 15, minimumOrder: 300, maximumDiscount: 500, firstOrderOnly: true, expiresAt: new Date('2030-12-31') },
    { code: 'FREESHIP', name: 'Free Delivery', type: 'flat', value: 49, minimumOrder: 499, expiresAt: new Date('2030-12-31') },
    { code: 'MATCHA10', name: 'Matcha Moment', type: 'percentage', value: 10, minimumOrder: 199, maximumDiscount: 200, expiresAt: new Date('2030-12-31') },
    { code: 'HANAMI500', name: 'Hanami Feast', type: 'flat', value: 500, minimumOrder: 1499, maximumDiscount: 500, expiresAt: new Date('2030-12-31') },
    { code: 'BENTO100', name: 'Bento Lunch', type: 'flat', value: 100, minimumOrder: 599, expiresAt: new Date('2030-12-31') }
  ]
  for (const coupon of coupons) await Coupon.findOneAndUpdate({ code: coupon.code }, coupon, { upsert: true, runValidators: true, new: true })

  const demoUsers = [
    { name: 'Sakura Admin', email: 'admin@sakurafood.local', password: 'SakuraAdmin123', role: 'admin' },
    { name: 'Sakura Customer', email: 'customer@sakurafood.local', password: 'SakuraCustomer123', role: 'customer' },
    { name: 'Sakura Delivery', email: 'delivery@sakurafood.local', password: 'SakuraDelivery123', role: 'delivery' }
  ]
  for (const demo of demoUsers) {
    const existing = await User.findOne({ email: demo.email })
    if (!existing) await User.create(demo)
  }
  console.log(`Seeded ${seedProducts.length} dishes, ${seedCategories.length} categories, 5 coupons, and 3 demo users.`)
} finally {
  await mongoose.disconnect()
}
