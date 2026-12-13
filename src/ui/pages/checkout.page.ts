import { expect, type Page } from '@playwright/test'
import { type Credentials, receipt } from '../../api/contracts'
import { shop } from '../../config'
import { CartLine } from '../components/cart-line'
import { seedTab } from '../seed-tab'

export class CheckoutPage {
  constructor(private readonly page: Page) {}
  get total() {
    return this.page.getByTestId('cart-total')
  }
  get confirmation() {
    return this.page.locator('#order-confirmation')
  }
  get city() {
    return this.page.getByTestId('city')
  }
  get submit() {
    return this.page.getByTestId('finish')
  }
  get loginError() {
    return this.page.getByTestId('login-error')
  }
  get email() {
    return this.page.getByTestId('email')
  }
  get proceed() {
    return this.page.getByTestId('proceed-2')
  }
  line(name: string) {
    return new CartLine(
      this.page.getByRole('row').filter({ has: this.page.getByText(name, { exact: true }) }),
    )
  }
  async open(cartId: string, token?: string) {
    await seedTab(this.page, cartId, token)
    await this.page.goto('/checkout', { waitUntil: 'domcontentloaded' })
  }
  async begin() {
    await this.page.getByTestId('proceed-1').click()
  }
  async signIn({ email, password }: Credentials) {
    await this.email.fill(email)
    await this.page.getByTestId('password').fill(password)
    await this.page.getByTestId('login-submit').click()
  }
  async acceptAddress() {
    // Postcode lookup shifts the button while the address form is settling.
    const next = this.page.getByTestId('proceed-3')
    await expect(next).toBeEnabled()
    await next.press('Enter')
  }
  async payOnDelivery() {
    await this.page.getByTestId('payment-method').selectOption('cash-on-delivery')
    // Toolshop validates payment first. The confirmation click then creates the invoice.
    await this.submit.click()
  }
  get paymentSuccess() {
    return this.page.getByTestId('payment-success-message')
  }
  async confirmOrder() {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => r.url() === `${shop.api}/invoices` && r.request().method() === 'POST',
      ),
      this.submit.click(),
    ])
    if (response.status() !== 201) throw new Error(`POST /invoices returned ${response.status()}`)
    return receipt.parse(await response.json())
  }
}
