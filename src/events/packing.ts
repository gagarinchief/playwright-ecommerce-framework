import type { EachMessagePayload } from 'kafkajs'
import { Partitioners } from 'kafkajs'
import { createPool } from 'mysql2/promise'
import { lineChange, messageKey, topics } from './contracts'
import { broker } from './stream'

function parse(value: Buffer | null): unknown {
  try {
    return value ? JSON.parse(value.toString()) : null
  } catch {
    return null
  }
}

// A downstream example owned by this repository. Toolshop only writes its own tables.
export class PackingConsumer {
  private readonly kafka = broker('packing')
  private readonly consumer = this.kafka.consumer({ groupId: 'packing-v1', maxWaitTimeInMs: 150 })
  private readonly producer = this.kafka.producer({
    createPartitioner: Partitioners.DefaultPartitioner,
  })
  private readonly pool = createPool({
    host: '127.0.0.1',
    port: 23306,
    database: 'packing',
    user: 'packer',
    password: 'disposable-packer',
    connectionLimit: 2,
  })
  private failure?: Error

  async start() {
    this.consumer.on(this.consumer.events.CRASH, ({ payload }) => {
      this.failure = payload.error
    })
    await this.producer.connect()
    await this.consumer.connect()
    await this.consumer.subscribe({ topics: [topics.lines, topics.replay], fromBeginning: true })
    await this.consumer.run({
      autoCommitThreshold: 1,
      eachMessage: async (record) => this.accept(record),
    })
  }

  private async accept({ topic, partition, message }: EachMessagePayload) {
    if (message.value === null) return // Kafka compaction tombstone
    const key = messageKey.safeParse(parse(message.key))
    const event = lineChange.safeParse(parse(message.value))
    if (
      !event.success ||
      !key.success ||
      event.data.op !== 'c' ||
      event.data.after?.id !== key.data.id ||
      event.data.before !== null
    ) {
      // Quarantine metadata only. An unavailable broker or database must fail processing.
      await this.producer.send({
        topic: topics.dead,
        messages: [
          {
            key: JSON.stringify(key.success ? key.data : { id: null }),
            value: JSON.stringify({
              reason: 'invalid-line',
              topic,
              partition,
              offset: message.offset,
            }),
          },
        ],
      })
      return
    }
    const line = event.data.after
    // On redelivery update diagnostics only. Never add the same units twice.
    await this.pool.execute(
      `INSERT INTO packing.lines(line_id, invoice_id, product_id, units) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE deliveries = deliveries + 1`,
      [line.id, line.invoice_id, line.product_id, line.quantity],
    )
  }

  async close() {
    try {
      await this.consumer.disconnect()
    } finally {
      await Promise.all([this.producer.disconnect(), this.pool.end()])
    }
    if (this.failure) throw this.failure
  }
}
