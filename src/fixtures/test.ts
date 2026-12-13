import { CatalogPage } from '../ui/pages/catalog.page'
import { CheckoutPage } from '../ui/pages/checkout.page'
import { ProductPage } from '../ui/pages/product.page'
import { test as api } from './api'

export const test = api.extend<{
  catalog: CatalogPage
  detail: ProductPage
  checkout: CheckoutPage
}>({
  catalog: async ({ page }, use) => {
    await use(new CatalogPage(page))
  },
  detail: async ({ page }, use) => {
    await use(new ProductPage(page))
  },
  checkout: async ({ page }, use) => {
    await use(new CheckoutPage(page))
  },
})
export { expect } from './api'
