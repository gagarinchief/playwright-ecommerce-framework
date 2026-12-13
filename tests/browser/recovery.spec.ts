import { shop } from '../../src/config'
import { expect, test } from '../../src/fixtures/test'

test('Search clears stale results after a 503 and recovers on retry', { tag: '@mock' }, async ({
  page,
  catalog,
}) => {
  await catalog.open()
  await expect(catalog.names).toHaveCount(9)
  let intercepted = false
  await page.route(
    `${shop.api}/products/search**`,
    async (route) => {
      intercepted = true
      await route.fulfill({ status: 503, json: { message: 'Search unavailable' } })
    },
    { times: 1 },
  )
  await catalog.search('Bolt Cutters')
  await expect(catalog.empty).toBeVisible()
  expect(intercepted).toBe(true)
  await expect(catalog.names).toHaveCount(0)
  await catalog.search('Bolt Cutters')
  await expect(catalog.names).toHaveText(['Bolt Cutters'])
})

test('Failed payment keeps the cart and creates no invoice', { tag: '@mock' }, async ({
  page,
  checkout,
  token,
  buyer,
  invoices,
  carts,
  filledCart,
}) => {
  await page.route(`${shop.api}/payment/check`, (route) =>
    route.fulfill({ status: 422, json: { error: 'Payment declined' } }),
  )
  await checkout.open(filledCart.id, token)
  await checkout.begin()
  await checkout.proceed.click()
  await expect(checkout.city).toHaveValue(buyer.address.city)
  await checkout.acceptAddress()
  await checkout.payOnDelivery()
  await expect(page.getByTestId('payment-error-message')).toHaveText('Payment declined')
  await expect(checkout.confirmation).toBeHidden()
  expect((await invoices.history()).total).toBe(0)
  expect((await carts.get(filledCart.id)).cart_items).toMatchObject([
    { product_id: filledCart.product.id, quantity: filledCart.quantity },
  ])
})
