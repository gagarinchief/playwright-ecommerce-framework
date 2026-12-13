import { Partitioners } from 'kafkajs'
import { topics } from '../events/contracts'
import { PackingConsumer } from '../events/packing'
import { broker, ChangeStream } from '../events/stream'
import { test as base } from './sql'

type Fixtures = {
  changes: ChangeStream
  replay: (id: string, values: unknown[]) => Promise<void>
}

export const test = base.extend<Fixtures>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires an explicit fixture argument.
  changes: async ({}, use) => {
    const changes = new ChangeStream()
    try {
      await changes.start()
      await use(changes)
    } finally {
      await changes.close()
    }
  },
  // Only replay tests run the example consumer. Synthetic messages never enter a CDC topic.
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires an explicit fixture argument.
  replay: async ({}, use) => {
    const packing = new PackingConsumer()
    const producer = broker('qa-replay').producer({
      createPartitioner: Partitioners.DefaultPartitioner,
    })
    try {
      await packing.start()
      await producer.connect()
      await use(async (id, values) => {
        await producer.send({
          topic: topics.replay,
          messages: values.map((value) => ({
            key: JSON.stringify({ id }),
            value: JSON.stringify(value),
          })),
        })
      })
    } finally {
      await Promise.all([producer.disconnect(), packing.close()])
    }
  },
})
export { expect } from './sql'
