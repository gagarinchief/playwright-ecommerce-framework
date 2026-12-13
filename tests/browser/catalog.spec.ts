import { expect, test } from '../../src/fixtures/test'
import { seedTab } from '../../src/ui/seed-tab'

test('Search opens the selected SKU and adds two units to an empty cart', {
  tag: '@smoke',
}, async ({ catalog, detail, checkout, cartId, carts, page, pliers }) => {
  await seedTab(page, cartId)
  await catalog.open()
  await expect(catalog.names).toHaveCount(9)
  await catalog.search(pliers.name)
  await expect(catalog.names).toHaveText([pliers.name])
  await catalog.select(pliers.name)
  await expect(detail.title).toHaveText(pliers.name)
  await detail.increment()
  await detail.add()
  await expect(detail.header.count).toHaveText('2')
  await detail.header.openCart()
  await expect(checkout.line(pliers.name).quantity).toHaveValue('2')
  expect((await carts.get(cartId)).cart_items).toMatchObject([
    { product_id: pliers.id, quantity: 2 },
  ])
})

test('Empty results clear when the filter is reset', async ({ catalog }) => {
  await catalog.open()
  await expect(catalog.names).toHaveCount(9)
  await catalog.search('absent-SKU-001-f0e')
  await expect(catalog.empty).toBeVisible()
  await expect(catalog.names).toHaveCount(0)
  await catalog.reset()
  await expect(catalog.names).toHaveCount(9)
  await expect(catalog.empty).toBeHidden()
})

test('Quantity cannot drop below one', async ({ detail, pliers }) => {
  await detail.open(pliers.id)
  await expect(detail.quantity).toHaveValue('1')
  await detail.decrement()
  await expect(detail.quantity).toHaveValue('1')
  await detail.increment()
  await expect(detail.quantity).toHaveValue('2')
  await detail.decrement()
  await expect(detail.quantity).toHaveValue('1')
})

for (const direction of ['asc', 'desc'] as const) {
  test(`Sort results by price (${direction})`, async ({ catalog, page }) => {
    await catalog.open()
    await expect(catalog.names).toHaveCount(9)
    await catalog.sortByPrice(direction)
    await expect(page.getByTestId('sorting_completed')).toBeVisible()
    await expect(catalog.prices).toHaveCount(9)
    const prices = (await catalog.prices.allTextContents()).map((text) =>
      Number(text.replace('$', '').trim()),
    )
    expect(prices.every(Number.isFinite)).toBe(true)
    expect(new Set(prices).size).toBeGreaterThan(1)
    expect(prices).toEqual([...prices].sort((a, b) => (direction === 'asc' ? a - b : b - a)))
  })
}

test('Cart count survives navigation back to the catalog', async ({
  catalog,
  filledCart,
  page,
  checkout,
}) => {
  await checkout.open(filledCart.id)
  await expect(checkout.total).toHaveText('$28.30')
  await page.getByTestId('continue-shopping').click()
  await expect(catalog.names).toHaveCount(9)
  await expect(catalog.header.count).toHaveText('2')
  await catalog.header.openCart()
  await expect(checkout.line(filledCart.product.name).quantity).toHaveValue('2')
})

test('Clearing a comparison removes the selected products', async ({
  catalog,
  page,
  pliers,
  products,
}) => {
  const second = await products.byName('Bolt Cutters')
  await catalog.open()
  const controls = [pliers, second].map((item) =>
    page.getByTestId(`product-${item.id}`).getByTestId('compare-btn'),
  )
  for (const control of controls) {
    await control.click()
    await expect(control).toHaveAttribute('aria-pressed', 'true')
  }
  await page.getByTestId('clear-comparison').click()
  await expect(page.getByTestId('comparison-bar')).toBeHidden()
  for (const control of controls) await expect(control).toHaveAttribute('aria-pressed', 'false')
})
