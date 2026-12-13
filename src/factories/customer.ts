import { randomUUID } from 'node:crypto'
import type { Address, Registration } from '../api/contracts'

export function makeAddress({ postcode, ...locality }: Address): Registration['address'] {
  return { ...locality, postal_code: postcode }
}

export function makeCustomer(
  address: Registration['address'],
  overrides: Partial<Registration> = {},
): Registration {
  return {
    first_name: 'Jamie',
    last_name: 'Reed',
    email: `shop-${randomUUID()}@example.test`,
    password: `Ab7!${randomUUID()}`,
    phone: '6175550110',
    dob: '1990-05-04',
    address,
    ...overrides,
  }
}
