import type { Page } from '@playwright/test'
import { shop } from '../config'
export async function seedTab(page: Page, cartId: string, token?: string) {
  // Seed a fresh tab once. Reloading after checkout must not restore a consumed cart.
  await page.addInitScript(
    ({ origin, cartId, token }) => {
      if (location.origin !== origin || window !== window.top || sessionStorage.getItem('seeded'))
        return
      sessionStorage.setItem('cart_id', cartId)
      if (token) localStorage.setItem('auth-token', token)
      sessionStorage.setItem('seeded', '1')
    },
    { origin: shop.web, cartId, token },
  )
}
