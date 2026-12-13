import { makeCustomer } from '../../src/factories/customer'
import { expect, test } from '../../src/fixtures/api'

test('New shopper can sign in and retrieve their own profile', { tag: '@smoke' }, async ({
  customers,
  buyer,
  token,
}) => {
  expect(await customers.profile(token)).toEqual({
    id: buyer.id,
    email: buyer.email,
    first_name: buyer.first_name,
    last_name: buyer.last_name,
  })
})

test('Duplicate email registration returns a field error', async ({ http, buyer }) => {
  const duplicate = makeCustomer(buyer.address, { email: buyer.email, first_name: 'Alex' })
  const result = await http.post('/users/register', { data: duplicate })
  expect(result.status()).toBe(409)
  expect(await result.json()).toHaveProperty('email.0')
})

test('Registration requires both identity and credentials', async ({ http }) => {
  const response = await http.post('/users/register', { data: {} })
  expect(response.status()).toBe(422)
  expect(await response.json()).toMatchObject({
    first_name: expect.any(Array),
    last_name: expect.any(Array),
    email: expect.any(Array),
    password: expect.any(Array),
  })
})

for (const path of ['/users/me', '/invoices']) {
  test(`Anonymous shoppers cannot read ${path}`, async ({ http }) => {
    const result = await http.get(path)
    expect(result.status()).toBe(401)
    expect(await result.json()).toMatchObject({ message: 'Unauthorized' })
  })
}

test('Lookup preserves leading zeroes in a US postcode', async ({ customers }) => {
  const address = await customers.lookup('US', '02108', '41')
  expect(address).toMatchObject({ country: 'US', postcode: '02108', house_number: '41' })
})

test('Lookup rejects a postcode with the wrong country format', async ({ http }) => {
  const response = await http.get('/postcode-lookup', {
    params: { country: 'US', postcode: 'abc' },
  })
  expect(response.status()).toBe(422)
  expect(await response.json()).toHaveProperty('message')
})

test('House numbers in one postal area share a city and state', async ({ customers }) => {
  const [a, b] = await Promise.all([
    customers.lookup('US', '02108', '41'),
    customers.lookup('US', '02108', '54'),
  ])
  expect(b).toMatchObject({ city: a.city, state: a.state, house_number: '54' })
  expect(a.house_number).toBe('41')
})
