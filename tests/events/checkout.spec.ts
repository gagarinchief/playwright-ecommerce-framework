import { invoiceChange, lineChange, stockChange, topics } from '../../src/events/contracts'
import { expect, test } from '../../src/fixtures/events'

test('One checkout reconciles the browser, REST API, SQL and Kafka', async ({
  changes,
  db,
  buyer,
  token,
  checkout,
  carts,
  cartId,
  products,
  invoices,
}) => {
  // Only this test purchases Bolt Cutters, so the inventory delta has one owner.
  const item = await products.byName('Bolt Cutters')
  const before = await db.stock(item.id)
  expect(before).toBeGreaterThan(0)
  await carts.add(cartId, item.id)
  const receipt = await test.step('Submit one unit through the storefront', async () => {
    await checkout.open(cartId, token)
    await expect(checkout.total).toHaveText('$48.41')
    await checkout.begin()
    await checkout.proceed.click()
    await expect(checkout.city).toHaveValue(buyer.address.city)
    await checkout.acceptAddress()
    await checkout.payOnDelivery()
    await expect(checkout.paymentSuccess).toBeVisible()
    return checkout.confirmOrder()
  })
  await expect(checkout.confirmation).toContainText(receipt.invoice_number)
  const saved = await db.invoice(receipt.id)
  const api = await invoices.get(receipt.id)
  expect(api).toMatchObject({
    ...receipt,
    total: 48.41,
    user_id: buyer.id,
    status: 'AWAITING_FULFILLMENT',
  })
  expect(saved).toEqual({
    id: receipt.id,
    invoice_number: api.invoice_number,
    user_id: buyer.id,
    status: api.status,
    total: '48.41',
  })

  await test.step('Match insert and final total update on the same invoice partition', async () => {
    const header = () => changes.forKey(topics.invoices, receipt.id)
    await expect.poll(() => header().length, { timeout: 15000 }).toBeGreaterThanOrEqual(2)
    const [created, updated] = header()
    if (!created || !updated) throw new Error('Missing invoice change')
    expect(created.partition).toBe(updated.partition)
    expect(BigInt(created.offset)).toBeLessThan(BigInt(updated.offset))
    const first = invoiceChange.parse(created.value)
    expect(first).toMatchObject({ op: 'c', before: null, after: { ...saved, total: null } })
    expect(invoiceChange.parse(updated.value)).toMatchObject({
      op: 'u',
      before: first.after,
      after: saved,
    })
  })
  await test.step('Match the line by primary key, independent of delivery order across topics', async () => {
    const lines = await db.lines(receipt.id)
    expect(lines).toHaveLength(1)
    const [line] = lines
    if (!line) throw new Error('Missing invoice line')
    expect(line).toMatchObject({ product_id: item.id, unit_price: '48.41', quantity: 1 })
    expect(api.invoicelines).toEqual([{ product_id: item.id, unit_price: 48.41, quantity: 1 }])
    await expect
      .poll(() => changes.forKey(topics.lines, line.id).map((r) => lineChange.parse(r.value)), {
        timeout: 15000,
      })
      .toContainEqual(expect.objectContaining({ op: 'c', before: null, after: line }))
  })
  await test.step('Wait for the Laravel queue worker to decrement stock', async () => {
    await expect.poll(() => db.stock(item.id), { timeout: 20000 }).toBe(before - 1)
    await expect
      .poll(() => changes.forKey(topics.stock, item.id).map((r) => stockChange.parse(r.value)), {
        timeout: 15000,
      })
      .toContainEqual(
        expect.objectContaining({
          op: 'u',
          before: { id: item.id, stock: before },
          after: { id: item.id, stock: before - 1 },
        }),
      )
  })
})
