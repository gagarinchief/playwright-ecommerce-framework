import { Partitioners } from 'kafkajs'
import { topics } from '../events/contracts'
import { PackingConsumer } from '../events/packing'
import { broker, ChangeStream } from '../events/stream'
import { test as base } from './sql'

type Send = (id: string, values: unknown[]) => Promise<void>
type Fixtures = {
  changes: ChangeStream
  replay: Send
  packing: { send: Send; stop: () => Promise<void>; start: () => Promise<void> }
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
  replay: async ({ packing }, use) => use(packing.send),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires an explicit fixture argument.
  packing: async ({}, use) => {
    let active: PackingConsumer | undefined
    async function start() {
      if (active) throw new Error('Consumer already active')
      active = new PackingConsumer()
      await active.start()
    }
    async function stop() {
      const current = active
      active = undefined
      await current?.close()
    }
    const producer = broker('qa-replay').producer({
      createPartitioner: Partitioners.DefaultPartitioner,
    })
    try {
      await start()
      await producer.connect()
      const send: Send = async (id, values) => {
        await producer.send({
          topic: topics.replay,
          messages: values.map((value) => ({
            key: JSON.stringify({ id }),
            value: JSON.stringify(value),
          })),
        })
      }
      await use({ send, stop, start })
    } finally {
      await Promise.all([producer.disconnect(), stop()])
    }
  },
})
export { expect } from './sql'
