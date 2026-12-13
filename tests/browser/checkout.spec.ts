import { expect, test } from '../../src/fixtures/test'

test('Cash on delivery creates one invoice for the signed-in buyer', { tag: '@smoke' }, async ({
  buyer,
  filledCart,
  token,
  checkout,
  invoices,
}) => {
  const { product, quantity } = filledCart
  const cents = Math.round(product.price * 100) * quantity
  await test.step('Review the API-prepared cart', async () => {
    await checkout.open(filledCart.id, token)
    await expect(checkout.line(product.name).quantity).toHaveValue(String(quantity))
    await expect(checkout.total).toHaveText(`$${(cents / 100).toFixed(2)}`)
  })
  await test.step('Confirm the saved billing address', async () => {
    await checkout.begin()
    await checkout.proceed.click()
    await expect(checkout.city).toHaveValue(buyer.address.city)
    await checkout.acceptAddress()
    await expect(checkout.submit).toBeDisabled()
  })
  await checkout.payOnDelivery()
  await expect(checkout.paymentSuccess).toHaveText('Payment was successful')
  const receipt = await test.step('Submit the order in the browser', () => checkout.confirmOrder())
  await expect(checkout.confirmation).toContainText(receipt.invoice_number)
  await test.step('Re-read the invoice and check ownership, line items and total', async () => {
    const saved = await invoices.get(receipt.id)
    expect(saved).toMatchObject({
      invoice_number: receipt.invoice_number,
      user_id: buyer.id,
      status: 'AWAITING_FULFILLMENT',
      billing_postal_code: buyer.address.postal_code,
      billing_city: buyer.address.city,
      total: cents / 100,
      invoicelines: [{ product_id: product.id, quantity, unit_price: product.price }],
    })
    expect(await invoices.history()).toEqual({ total: 1, data: [receipt] })
  })
})

test('Changing quantity updates the displayed total and persists across reload', async ({
  checkout,
  filledCart,
  page,
  carts,
}) => {
  await checkout.open(filledCart.id)
  const line = checkout.line(filledCart.product.name)
  await line.changeQuantity(3)
  await expect(line.total).toHaveText('$42.45')
  await expect(checkout.total).toHaveText('$42.45')
  await expect
    .poll(async () => (await carts.get(filledCart.id)).cart_items.map((i) => i.quantity))
    .toEqual([3])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(line.quantity).toHaveValue('3')
})

test('Signing in during checkout loads the saved address', async ({
  checkout,
  filledCart,
  buyer,
}) => {
  await checkout.open(filledCart.id)
  await checkout.begin()
  await checkout.signIn(buyer)
  await checkout.proceed.click()
  await expect(checkout.city).toHaveValue(buyer.address.city)
})

test('A rejected login leaves the shopper on the sign-in step', async ({
  checkout,
  filledCart,
}) => {
  await checkout.open(filledCart.id)
  await checkout.begin()
  await checkout.signIn({ email: 'absent@example.test', password: 'Invalid!897' })
  await expect(checkout.loginError).toBeVisible()
  await expect(checkout.email).toBeVisible()
  await expect(checkout.proceed).toBeHidden()
})
