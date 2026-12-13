import type { APIRequestContext } from '@playwright/test'
import { z } from 'zod'
import { invoice, type Registration, receipt } from './contracts'
import { read } from './response'

export class InvoicesClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}
  private get headers() {
    return { Authorization: `Bearer ${this.token}` }
  }
  async order(cartId: string, address: Registration['address']) {
    const response = await this.request.post('/invoices', {
      headers: this.headers,
      data: {
        cart_id: cartId,
        billing_street: address.street,
        billing_city: address.city,
        billing_state: address.state,
        billing_country: address.country,
        billing_postal_code: address.postal_code,
        payment_method: 'cash-on-delivery',
        payment_details: {},
      },
    })
    return read(response, receipt, 201)
  }
  async get(invoiceId: string) {
    return read(
      await this.request.get(`/invoices/${invoiceId}`, { headers: this.headers }),
      invoice,
    )
  }
  async history() {
    return read(
      await this.request.get('/invoices', { headers: this.headers }),
      z.object({ data: z.array(receipt), total: z.int().nonnegative() }),
    )
  }
}
