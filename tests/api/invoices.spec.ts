import { expect, test } from '../../src/fixtures/api'

test('A new shopper has an empty invoice history', async ({ invoices }) => {
  expect(await invoices.history()).toEqual({ total: 0, data: [] })
})

test('An incomplete order returns field errors without issuing an invoice', async ({
  http,
  invoices,
  token,
}) => {
  const response = await http.post('/invoices', {
    headers: { Authorization: `Bearer ${token}` },
    data: {},
  })
  expect(response.status()).toBe(422)
  expect(await response.json()).toMatchObject({
    cart_id: expect.any(Array),
    payment_method: expect.any(Array),
  })
  expect((await invoices.history()).total).toBe(0)
})

test('Mismatched billing city rejects the order and leaves the cart intact', async ({
  http,
  buyer,
  token,
  filledCart,
  carts,
  invoices,
}) => {
  const address = buyer.address
  const response = await http.post('/invoices', {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      billing_street: address.street,
      billing_city: 'Different City',
      billing_state: address.state,
      billing_country: address.country,
      billing_postal_code: address.postal_code,
      payment_method: 'cash-on-delivery',
      payment_details: {},
      cart_id: filledCart.id,
    },
  })
  expect(response.status()).toBe(422)
  expect(await response.json()).toHaveProperty('billing_country.0')
  expect((await invoices.history()).total).toBe(0)
  expect((await carts.get(filledCart.id)).cart_items).toMatchObject([
    { product_id: filledCart.product.id, quantity: filledCart.quantity },
  ])
})
