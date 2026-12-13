import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '../../src/fixtures/test'

test('Catalog controls have accessible names', { tag: '@a11y' }, async ({ page, catalog }) => {
  await catalog.open()
  await expect(catalog.names).toHaveCount(9)
  const result = await new AxeBuilder({ page })
    .include('#filters')
    .withRules(['label', 'select-name', 'button-name'])
    .analyze()
  expect(result.passes.length).toBeGreaterThan(0)
  expect(result.violations).toEqual([])
})

test('Keyboard users can submit a search with Enter', { tag: '@a11y' }, async ({
  page,
  catalog,
}) => {
  await catalog.open()
  await expect(catalog.names).toHaveCount(9)
  const field = page.getByRole('textbox', { name: /search/i })
  await field.fill('Bolt Cutters')
  await field.press('Enter')
  await expect(catalog.names).toHaveText(['Bolt Cutters'])
})
