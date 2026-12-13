import type { APIRequestContext } from '@playwright/test'
import { z } from 'zod'
import { invoice, receipt } from './contracts'
import { read } from './response'

export class InvoicesClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}
  private get headers() {
    return { Authorization: `Bearer ${this.token}` }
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
