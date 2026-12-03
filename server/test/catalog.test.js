import test from 'node:test'
import assert from 'node:assert/strict'
import { categories, products } from '../../client/src/data.js'

test('catalog includes all requested categories', () => {
  const names = new Set(categories.map((category) => category.name))
  for (const name of ['Sushi', 'Ramen', 'Bento', 'Tempura', 'Udon', 'Japanese Desserts', 'Matcha Drinks']) {
    assert.equal(names.has(name), true)
  }
})

test('catalog has at least 30 realistic menu products', () => {
  assert.ok(products.length >= 30)
  assert.ok(products.every((product) => product.name && product.price > 0 && product.image))
})
