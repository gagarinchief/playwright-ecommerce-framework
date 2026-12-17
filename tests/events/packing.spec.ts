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

function sampleLine() {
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
  return { id, row, envelope }
}

test('A replacement packing consumer drains the backlog without double-counting units', async ({
  packing,
  db,
}) => {
  const first = sampleLine()
  const checkpoint = sampleLine()
  const next = sampleLine()
  const waitForLine = (id: string, deliveries: number) =>
    expect
      .poll(() => db.packed(id), { timeout: 15000 })
      .toMatchObject([{ line_id: id, units: 3, deliveries }])
  await packing.send(first.id, [first.envelope])
  // The next record in the same partition proves processing advanced past the first.
  await packing.send(checkpoint.id, [checkpoint.envelope])
  await waitForLine(checkpoint.id, 1)
  await waitForLine(first.id, 1)
  await packing.stop()
  await packing.send(first.id, [first.envelope])
  await packing.send(next.id, [next.envelope])
  expect(await db.packed(next.id)).toEqual([])
  await packing.start()
  await waitForLine(next.id, 1)
  await waitForLine(first.id, 2)
})

test('A malformed line is quarantined and the next valid line still arrives', async ({
  changes,
  replay,
  db,
}) => {
  const { id, row, envelope } = sampleLine()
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
