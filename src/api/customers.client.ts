import type { APIRequestContext } from '@playwright/test'
import { address, type Credentials, customer, type Registration, session } from './contracts'
import { read } from './response'

export class CustomersClient {
  constructor(private readonly request: APIRequestContext) {}
  async lookup(country: string, postcode: string, houseNumber: string) {
    return read(
      await this.request.get('/postcode-lookup', {
        params: { country, postcode, house_number: houseNumber },
      }),
      address,
    )
  }
  async register(data: Registration) {
    return read(await this.request.post('/users/register', { data }), customer, 201)
  }
  async login({ email, password }: Credentials) {
    return read(await this.request.post('/users/login', { data: { email, password } }), session)
  }
  async profile(token: string) {
    return read(
      await this.request.get('/users/me', { headers: { Authorization: `Bearer ${token}` } }),
      customer,
    )
  }
}
