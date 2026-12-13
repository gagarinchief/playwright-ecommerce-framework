import { randomUUID } from 'node:crypto'
import { Kafka, logLevel } from 'kafkajs'
import { topics } from './contracts'

export function broker(clientId: string) {
  return new Kafka({
    clientId,
    brokers: ['127.0.0.1:19092'],
    logLevel: logLevel.ERROR,
    retry: { retries: 4 },
  })
}

export type RecordView = {
  topic: string
  partition: number
  offset: string
  key: string
  value: unknown
}

export class ChangeStream {
  private readonly kafka = broker('qa-observer')
  private readonly consumer = this.kafka.consumer({
    groupId: `qa-${randomUUID()}`,
    maxWaitTimeInMs: 150,
  })
  private readonly records: RecordView[] = []
  private failure?: Error

  async start() {
    const watched = [topics.invoices, topics.lines, topics.cart, topics.stock, topics.dead]
    // Take a fence BEFORE any action. Starting at the earliest offset also covers
    // messages produced between this call and Kafka's asynchronous group join.
    const admin = this.kafka.admin()
    const fences = new Map<string, bigint>()
    await admin.connect()
    try {
      for (const topic of watched) {
        for (const { partition, high } of await admin.fetchTopicOffsets(topic)) {
          fences.set(`${topic}-${partition}`, BigInt(high))
        }
      }
    } finally {
      await admin.disconnect()
    }
    this.consumer.on(this.consumer.events.CRASH, ({ payload }) => {
      this.failure = payload.error
    })
    await this.consumer.connect()
    await this.consumer.subscribe({ topics: watched, fromBeginning: true })
    await this.consumer.run({
      autoCommit: false,
      eachMessage: async ({ topic, partition, message }) => {
        const fence = fences.get(`${topic}-${partition}`)
        if (fence === undefined || BigInt(message.offset) < fence || message.value === null) return
        this.records.push({
          topic,
          partition,
          offset: message.offset,
          key: message.key?.toString() ?? '',
          value: JSON.parse(message.value.toString()),
        })
      },
    })
  }

  forKey(topic: string, id: string) {
    if (this.failure) throw this.failure
    return this.records.filter(
      (record) => record.topic === topic && JSON.parse(record.key).id === id,
    )
  }
  async close() {
    await this.consumer.disconnect()
  }
}
