import { randomUUID } from 'node:crypto'
import { lineChange, topics } from '../../src/events/contracts'
import { expect, test } from '../../src/fixtures/events'

test('Replaying a genuine invoice line does not double the units to pack', async ({
  changes,
  replay,
  filledCart,
  buyer,
  invoices,
  db,
}) => {
  const order = await invoices.order(filledCart.id, buyer.address)
  const [line] = await db.lines(order.id)
  if (!line) throw new Error('Missing invoice line')
  const captured = () => changes.forKey(topics.lines, line.id)
  await expect.poll(() => captured().length, { timeout: 15000 }).toBeGreaterThan(0)
  const change = captured()[0]?.value
  expect(lineChange.parse(change).after).toEqual(line)
  const expected = {
    line_id: line.id,
    invoice_id: order.id,
    product_id: filledCart.product.id,
    units: 2,
  }
  const packed = () => db.packed(line.id)
  await expect.poll(packed, { timeout: 15000 }).toEqual([{ ...expected, deliveries: 1 }])
  await replay(line.id, [change])
  await expect.poll(packed, { timeout: 15000 }).toEqual([{ ...expected, deliveries: 2 }])
})

test('A malformed line is quarantined and the next valid line still arrives', async ({
  changes,
  replay,
  db,
}) => {
  const id = randomUUID().replaceAll('-', '').slice(0, 26)
  const row = {
    id,
    invoice_id: 'A'.repeat(26),
    product_id: 'B'.repeat(26),
    quantity: 3,
    unit_price: '3.50',
  }
  const envelope = {
    source: { connector: 'mariadb', table: 'invoice_items', db: 'toolshop' },
    op: 'c',
    before: null,
    after: row,
  }
  await replay(id, [{ ...envelope, after: { ...row, quantity: -1 } }, envelope])
  const dead = () => changes.forKey(topics.dead, id).map((r) => r.value)
  await expect.poll(dead, { timeout: 15000 }).toEqual([
    {
      reason: 'invalid-line',
      topic: topics.replay,
      partition: 0,
      offset: expect.stringMatching(/^\d+$/),
    },
  ])
  await expect
    .poll(() => db.packed(id), { timeout: 15000 })
    .toEqual([
      {
        line_id: id,
        invoice_id: row.invoice_id,
        product_id: row.product_id,
        units: 3,
        deliveries: 1,
      },
    ])
})
