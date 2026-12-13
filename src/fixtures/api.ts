import { type APIRequestContext, test as base } from '@playwright/test'
import { CartsClient } from '../api/carts.client'
import type { Product, Registration } from '../api/contracts'
import { CustomersClient } from '../api/customers.client'
import { InvoicesClient } from '../api/invoices.client'
import { ProductsClient } from '../api/products.client'
import { shop } from '../config'
import { makeAddress, makeCustomer } from '../factories/customer'

type Fixtures = {
  http: APIRequestContext
  products: ProductsClient
  carts: CartsClient
  customers: CustomersClient
  invoices: InvoicesClient
  pliers: Product
  cartId: string
  filledCart: { id: string; product: Product; quantity: number }
  buyer: Registration & { id: string }
  token: string
}

export const test = base.extend<Fixtures>({
  http: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({
      baseURL: shop.api,
      extraHTTPHeaders: { Accept: 'application/json' },
      timeout: 12_000,
    })
    try {
      await use(context)
    } finally {
      await context.dispose()
    }
  },
  products: async ({ http }, use) => {
    await use(new ProductsClient(http))
  },
  carts: async ({ http }, use) => {
    await use(new CartsClient(http))
  },
  customers: async ({ http }, use) => {
    await use(new CustomersClient(http))
  },
  invoices: async ({ http, token }, use) => {
    await use(new InvoicesClient(http, token))
  },
  pliers: async ({ products }, use) => {
    await use(await products.byName('Combination Pliers'))
  },
  cartId: async ({ carts }, use) => {
    const id = await carts.create()
    try {
      await use(id)
    } finally {
      await carts.dispose(id)
    }
  },
  filledCart: async ({ cartId, carts, pliers }, use) => {
    const quantity = 2
    await carts.add(cartId, pliers.id, quantity)
    await use({ id: cartId, product: pliers, quantity })
  },
  buyer: async ({ customers }, use) => {
    const address = makeAddress(await customers.lookup('US', '02108', '41'))
    const data = makeCustomer(address)
    const { id } = await customers.register(data)
    await use({ ...data, id })
  },
  token: async ({ customers, buyer }, use) => {
    const session = await customers.login(buyer)
    await use(session.access_token)
  },
})
export { expect } from '@playwright/test'
