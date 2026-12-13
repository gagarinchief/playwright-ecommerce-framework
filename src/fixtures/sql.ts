import { ShopReader } from '../db/shop-reader'
import { test as base } from './test'

export const test = base.extend<{ db: ShopReader }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires destructuring even with no dependencies.
  db: async ({}, use) => {
    const db = new ShopReader()
    try {
      await use(db)
    } finally {
      await db.close()
    }
  },
})
export { expect } from './test'
