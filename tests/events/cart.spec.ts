import { cartChange, topics } from '../../src/events/contracts'
import { expect, test } from '../../src/fixtures/events'

test('Cart changes retain one key from insertion through removal', async ({
  changes,
  carts,
  cartId,
  pliers,
  db,
}) => {
  await carts.add(cartId, pliers.id, 2)
  const [line] = await db.cartLines(cartId)
  if (!line) throw new Error('Missing persisted cart item')
  await carts.setQuantity(cartId, pliers.id, 4)
  await carts.remove(cartId, pliers.id)
  const records = () => changes.forKey(topics.cart, line.id)
  await expect
    .poll(() => records().map((r) => cartChange.parse(r.value).op), { timeout: 15000 })
    .toContain('d')
  const events = records().map((r) => cartChange.parse(r.value))
  // Toolshop initializes quantity to zero and then increments it.
  const row = { ...line, cart_id: cartId }
  expect(events.map(({ op, before, after }) => ({ op, before, after }))).toEqual([
    { op: 'c', before: null, after: { ...row, quantity: 0 } },
    { op: 'u', before: { ...row, quantity: 0 }, after: row },
    { op: 'u', before: row, after: { ...row, quantity: 4 } },
    { op: 'd', before: { ...row, quantity: 4 }, after: null },
  ])
  expect(await db.cartLines(cartId)).toEqual([])
})

test('Interleaved writes for two customers are correlated by line ID', async ({
  changes,
  carts,
  cartId,
  pliers,
  db,
}) => {
  const other = await carts.create()
  try {
    await Promise.all([carts.add(cartId, pliers.id, 1), carts.add(other, pliers.id, 3)])
    for (const [id, quantity] of [
      [cartId, 1],
      [other, 3],
    ] as const) {
      const [line] = await db.cartLines(id)
      if (!line) throw new Error('Missing cart item')
      await expect
        .poll(
          () => changes.forKey(topics.cart, line.id).map((r) => cartChange.parse(r.value).after),
          { timeout: 15000 },
        )
        .toContainEqual({ id: line.id, cart_id: id, product_id: pliers.id, quantity })
    }
  } finally {
    await carts.dispose(other)
  }
})
