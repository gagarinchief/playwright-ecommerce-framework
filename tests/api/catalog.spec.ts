import { expect, test } from '../../src/fixtures/api'

test('Product details match the catalog listing', { tag: '@smoke' }, async ({
  products,
  pliers,
}) => {
  expect(await products.get(pliers.id)).toEqual(pliers)
  expect(pliers).toMatchObject({ name: 'Combination Pliers', price: 14.15, in_stock: true })
})

test('Paging returns a second distinct set of products', async ({ products }) => {
  const [first, second] = await Promise.all([products.list(), products.list({ page: 2 })])
  expect(first.current_page).toBe(1)
  expect(second.current_page).toBe(2)
  expect(first.data).toHaveLength(first.per_page)
  expect(second.data.length).toBeGreaterThan(0)
  expect(first.total).toBe(second.total)
  const ids = [...first.data, ...second.data].map((item) => item.id)
  expect(new Set(ids).size).toBe(ids.length)
})

for (const direction of ['asc', 'desc'] as const) {
  test(`Price order stays ${direction} across a page boundary`, async ({ products }) => {
    const sort = `price,${direction}` as const
    const first = await products.list({ sort })
    const next = await products.list({ sort, page: 2 })
    expect(next.data.length).toBeGreaterThan(0)
    const prices = [...first.data, ...next.data].map((item) => item.price)
    expect(new Set(prices).size).toBeGreaterThan(1)
    expect(prices).toEqual([...prices].sort((a, b) => (direction === 'asc' ? a - b : b - a)))
  })
}

test('Search is case insensitive and includes the seeded product', async ({ products, pliers }) => {
  const result = await products.search('cOmBiNaTiOn PlIeRs')
  expect(result.data).toContainEqual(pliers)
})

test('Unmatched search returns an empty page', async ({ products }) => {
  expect(await products.search('absent-SKU-001-f0e')).toMatchObject({ total: 0, data: [] })
})

test('Unknown product returns a structured 404', async ({ http }) => {
  const response = await http.get('/products/unknown')
  expect(response.status()).toBe(404)
  expect(await response.json()).toMatchObject({ message: 'Requested item not found' })
})

test('Product suggestions exclude the current item and contain no duplicates', async ({
  products,
  pliers,
}) => {
  const suggestions = await products.related(pliers.id)
  const ids = suggestions.map((item) => item.id)
  expect(ids.length).toBeGreaterThan(0)
  expect(ids).not.toContain(pliers.id)
  expect(new Set(ids).size).toBe(ids.length)
})
