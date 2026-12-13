import { expect, test } from '../../src/fixtures/sql'

test('Adding an existing SKU updates the same physical line', async ({ carts, db, filledCart }) => {
  const { id, product } = filledCart
  const original = await db.cartLines(id)
  expect(original).toMatchObject([{ product_id: product.id, quantity: 2 }])
  await carts.add(id, product.id)
  expect(await db.cartLines(id)).toEqual([{ ...original[0], quantity: 3 }])
})

test('Deleting a non-empty cart removes its child records', async ({ db, filledCart, http }) => {
  const { id } = filledCart
  expect(await db.hasCart(id)).toBe(true)
  expect(await db.cartLines(id)).toHaveLength(1)
  expect((await http.delete(`/carts/${id}`)).status()).toBe(204)
  expect(await db.hasCart(id)).toBe(false)
  expect(await db.cartLines(id)).toEqual([])
})

test('An invalid edit leaves the persisted row untouched', async ({ db, filledCart, http }) => {
  const { id, product } = filledCart
  const before = await db.cartLines(id)
  expect(before).toHaveLength(1)
  const response = await http.put(`/carts/${id}/product/quantity`, {
    data: { product_id: product.id, quantity: -1 },
  })
  expect(response.status()).toBe(422)
  expect(await db.cartLines(id)).toEqual(before)
})

test('Rejected checkout writes no header for the new shopper', async ({
  db,
  buyer,
  http,
  token,
  filledCart,
}) => {
  const response = await http.post('/invoices', {
    data: { cart_id: filledCart.id },
    headers: { Authorization: `Bearer ${token}` },
  })
  expect(response.status()).toBe(422)
  expect(await db.invoicesFor(buyer.id)).toEqual([])
  expect(await db.cartLines(filledCart.id)).toMatchObject([{ quantity: 2 }])
})

test('Two different SKUs reconcile to one invoice down to the cent', async ({
  db,
  buyer,
  carts,
  filledCart,
  products,
  invoices,
}) => {
  const second = await products.byName('Slip Joint Pliers')
  await carts.add(filledCart.id, second.id, 1)
  const order = await invoices.order(filledCart.id, buyer.address)
  expect(await db.invoicesFor(buyer.id)).toEqual([{ id: order.id }])
  expect(await db.invoice(order.id)).toEqual({
    id: order.id,
    invoice_number: order.invoice_number,
    user_id: buyer.id,
    total: '37.47',
    status: 'AWAITING_FULFILLMENT',
  })
  const lines = await db.lines(order.id)
  expect(lines).toHaveLength(2)
  expect(lines).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        product_id: filledCart.product.id,
        quantity: 2,
        unit_price: '14.15',
      }),
      expect.objectContaining({ product_id: second.id, quantity: 1, unit_price: '9.17' }),
    ]),
  )
  const sum = lines.reduce(
    (cents, line) => cents + Number(line.unit_price.replace('.', '')) * line.quantity,
    0,
  )
  expect(sum).toBe(3747)
  expect(order.total).toBe(sum / 100)
})
