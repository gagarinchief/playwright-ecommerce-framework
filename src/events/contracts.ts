import { z } from 'zod'

export const topics = {
  invoices: 'shop.toolshop.invoices',
  lines: 'shop.toolshop.invoice_items',
  cart: 'shop.toolshop.cart_items',
  stock: 'shop.toolshop.products',
  replay: 'qa.replay',
  dead: 'qa.dead-letter',
} as const

const id = z.string().length(26)
const price = z.string().regex(/^\d+\.\d{2}$/)
export const messageKey = z.object({ id })

function change<T extends z.ZodType>(table: string, row: T) {
  return z.object({
    source: z.object({
      connector: z.literal('mariadb'),
      db: z.literal('toolshop'),
      table: z.literal(table),
    }),
    op: z.enum(['c', 'u', 'd']),
    before: row.nullable(),
    after: row.nullable(),
  })
}

export const invoiceChange = change(
  'invoices',
  z.strictObject({
    id,
    user_id: id.nullable(),
    invoice_number: z.string(),
    total: price.nullable(),
    status: z.string(),
  }),
)
export const lineChange = change(
  'invoice_items',
  z.strictObject({
    id,
    invoice_id: id,
    product_id: id,
    quantity: z.int().positive(),
    unit_price: price,
  }),
)
export const cartChange = change(
  'cart_items',
  z.strictObject({
    id,
    cart_id: id,
    product_id: id,
    quantity: z.int().nonnegative(),
  }),
)
export const stockChange = change('products', z.strictObject({ id, stock: z.int() }))
