import { createPool } from 'mysql2/promise'
import { z } from 'zod'

// Keep DECIMAL values as strings until the test compares them with integer cents.
const id = z.string().length(26)
const decimal = z.string().regex(/^\d+\.\d{2}$/)
const cartLine = z.object({ id, product_id: id, quantity: z.int().positive() })
const savedLine = cartLine.extend({ unit_price: decimal, invoice_id: id })
const savedInvoice = z.object({
  id,
  invoice_number: z.string(),
  user_id: id,
  status: z.string(),
  total: decimal,
})
const packedLine = z.object({
  line_id: id,
  invoice_id: id,
  product_id: id,
  units: z.int().positive(),
  deliveries: z.int().positive(),
})

export class ShopReader {
  private readonly pool = createPool({
    host: '127.0.0.1',
    port: 23306,
    database: 'toolshop',
    user: 'qa_reader',
    password: 'disposable-reader',
    connectionLimit: 2,
    connectTimeout: 5000,
  })

  private async query<T>(statement: string, key: string, schema: z.ZodType<T>) {
    const [rows] = await this.pool.execute(statement, [key])
    return schema.parse(rows)
  }
  cartLines(cartId: string) {
    return this.query(
      'SELECT id, product_id, quantity FROM cart_items WHERE cart_id = ? ORDER BY product_id',
      cartId,
      cartLine.array(),
    )
  }
  hasCart(cartId: string) {
    return this.query(
      'SELECT id FROM carts WHERE id = ?',
      cartId,
      z.array(z.object({ id })).transform((rows) => rows.length === 1),
    )
  }
  invoice(invoiceId: string) {
    return this.query(
      'SELECT id, invoice_number, user_id, status, total FROM invoices WHERE id = ?',
      invoiceId,
      z.tuple([savedInvoice]).transform(([row]) => row),
    )
  }
  lines(invoiceId: string) {
    return this.query(
      'SELECT id, invoice_id, product_id, quantity, unit_price FROM invoice_items WHERE invoice_id = ? ORDER BY product_id',
      invoiceId,
      savedLine.array(),
    )
  }
  invoicesFor(buyerId: string) {
    return this.query(
      'SELECT id FROM invoices WHERE user_id = ?',
      buyerId,
      z.array(z.object({ id })),
    )
  }
  stock(productId: string) {
    return this.query(
      'SELECT stock FROM products WHERE id = ?',
      productId,
      z.tuple([z.object({ stock: z.int() })]).transform(([row]) => row.stock),
    )
  }
  packed(lineId: string) {
    return this.query(
      'SELECT line_id, invoice_id, product_id, units, deliveries FROM packing.lines WHERE line_id = ?',
      lineId,
      packedLine.array(),
    )
  }
  close() {
    return this.pool.end()
  }
}
