import type { Locator } from '@playwright/test'

export class CartLine {
  constructor(private readonly row: Locator) {}
  get quantity() {
    return this.row.getByTestId('product-quantity')
  }
  get total() {
    return this.row.getByTestId('line-price')
  }
  async changeQuantity(value: number) {
    await this.quantity.fill(String(value))
    await this.quantity.blur()
  }
}
