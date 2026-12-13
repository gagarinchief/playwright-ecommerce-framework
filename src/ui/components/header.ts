import type { Page } from '@playwright/test'

export class Header {
  constructor(private readonly page: Page) {}
  get count() {
    return this.page.getByTestId('cart-quantity')
  }
  async openCart() {
    await this.page.getByTestId('nav-cart').click()
  }
}
