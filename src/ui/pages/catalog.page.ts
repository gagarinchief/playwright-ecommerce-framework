import type { Page } from '@playwright/test'
import { Header } from '../components/header'

export class CatalogPage {
  readonly header: Header
  constructor(private readonly page: Page) {
    this.header = new Header(page)
  }
  get names() {
    return this.page.getByTestId('product-name')
  }
  get empty() {
    return this.page.getByTestId('no-results')
  }
  get prices() {
    return this.page.getByTestId('product-price')
  }
  async open() {
    await this.page.goto('/', { waitUntil: 'domcontentloaded' })
  }
  async search(query: string) {
    await this.page.getByTestId('search-query').fill(query)
    await this.page.getByTestId('search-submit').click()
  }
  async reset() {
    await this.page.getByTestId('search-reset').click()
  }
  async sortByPrice(direction: 'asc' | 'desc') {
    await this.page.getByTestId('sort').selectOption(`price,${direction}`)
  }
  async select(name: string) {
    await this.page.getByRole('heading', { name, exact: true }).click()
  }
}
