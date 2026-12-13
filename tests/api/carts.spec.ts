import { expect, test } from '../../src/fixtures/api'

test('New carts have no pre-existing lines', async ({ carts, cartId }) => {
  expect(await carts.get(cartId)).toEqual({ id: cartId, cart_items: [] })
})

test('Adding the same SKU increments one line', { tag: '@smoke' }, async ({
  carts,
  filledCart,
}) => {
  const { id, product, quantity } = filledCart
  await carts.add(id, product.id)
  expect((await carts.get(id)).cart_items).toEqual([
    { product_id: product.id, product, quantity: quantity + 1 },
  ])
})

test('Quantity replacement is idempotent', async ({ carts, filledCart }) => {
  const { id, product } = filledCart
  await carts.setQuantity(id, product.id, 4)
  await carts.setQuantity(id, product.id, 4)
  expect((await carts.get(id)).cart_items).toMatchObject([{ product_id: product.id, quantity: 4 }])
})

test('Removing one line preserves the other SKU and its quantity', async ({
  carts,
  filledCart,
  products,
}) => {
  const second = await products.byName('Bolt Cutters')
  await carts.add(filledCart.id, second.id, 3)
  await carts.remove(filledCart.id, filledCart.product.id)
  expect((await carts.get(filledCart.id)).cart_items).toMatchObject([
    { product_id: second.id, quantity: 3 },
  ])
})

test('Deleted cart cannot be fetched by its ID', async ({ http, cartId }) => {
  const url = `/carts/${cartId}`
  expect((await http.delete(url)).status()).toBe(204)
  expect((await http.get(url)).status()).toBe(404)
})

test('Concurrent shoppers see only their own cart lines', async ({
  carts,
  cartId,
  pliers,
  products,
}) => {
  const second = await carts.create()
  try {
    const other = await products.byName('Bolt Cutters')
    await Promise.all([carts.add(cartId, pliers.id), carts.add(second, other.id, 2)])
    const [a, b] = await Promise.all([carts.get(cartId), carts.get(second)])
    expect(a.cart_items).toMatchObject([{ product_id: pliers.id, quantity: 1 }])
    expect(b.cart_items).toMatchObject([{ product_id: other.id, quantity: 2 }])
  } finally {
    await carts.dispose(second)
  }
})

for (const quantity of [0, -1, 1.5]) {
  test(`Reject quantity ${quantity} without mutating an existing line`, async ({
    http,
    carts,
    filledCart,
  }) => {
    const { id, product } = filledCart
    const result = await http.post(`/carts/${id}`, { data: { product_id: product.id, quantity } })
    expect(result.status()).toBe(422)
    expect(await result.json()).toHaveProperty('errors.quantity.0')
    expect((await carts.get(id)).cart_items).toMatchObject([
      { product_id: product.id, quantity: filledCart.quantity },
    ])
  })
}

test('Unknown SKU leaves the cart empty', async ({ http, carts, cartId }) => {
  const result = await http.post(`/carts/${cartId}`, {
    data: { product_id: 'unknown', quantity: 1 },
  })
  expect(result.status()).toBe(422)
  expect(await result.json()).toHaveProperty('errors.product_id.0')
  expect((await carts.get(cartId)).cart_items).toEqual([])
})

test('Single-unit limit applies when the same restricted SKU is added twice', async ({
  http,
  carts,
  cartId,
  products,
}) => {
  const item = await products.byName('Thor Hammer')
  await carts.add(cartId, item.id)
  const response = await http.post(`/carts/${cartId}`, {
    data: { product_id: item.id, quantity: 1 },
  })
  expect(response.status()).toBe(400)
  expect(await response.json()).toMatchObject({ message: expect.stringContaining('only have one') })
  expect((await carts.get(cartId)).cart_items).toMatchObject([{ product_id: item.id, quantity: 1 }])
})

test('An edit cannot bypass the one-per-cart rule', async ({ carts, products, cartId, http }) => {
  const { id } = await products.byName('Thor Hammer')
  await carts.add(cartId, id)
  const response = await http.put(`/carts/${cartId}/product/quantity`, {
    data: { product_id: id, quantity: 2 },
  })
  expect(response.status()).toBe(400)
  expect((await carts.get(cartId)).cart_items).toMatchObject([{ product_id: id, quantity: 1 }])
})
