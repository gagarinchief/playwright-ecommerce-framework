import type { Page } from '@playwright/test'
import { Header } from '../components/header'

export class ProductPage {
  readonly header: Header
  constructor(private readonly page: Page) {
    this.header = new Header(page)
  }
  get title() {
    return this.page.locator('h1').and(this.page.getByTestId('product-name'))
  }
  get quantity() {
    return this.page.getByTestId('quantity')
  }
  async open(id: string) {
    await this.page.goto(`/product/${id}`, { waitUntil: 'domcontentloaded' })
  }
  async increment() {
    await this.page.getByTestId('increase-quantity').click()
  }
  async decrement() {
    await this.page.getByTestId('decrease-quantity').click()
  }
  async add() {
    await this.page.getByTestId('add-to-cart').click()
  }
}
