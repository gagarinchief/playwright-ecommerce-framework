import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import kafkaJs from 'kafkajs'

const events = process.argv[2] === 'events'
function load(name) {
  return readFileSync(new URL(name, import.meta.url), 'utf8')
}

function sql(input) {
  return execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'mariadb',
      'sh',
      '-c',
      'exec mysql -N -uroot -p"$MYSQL_ROOT_PASSWORD"',
    ],
    { input, encoding: 'utf8' },
  ).trim()
}
sql(load('reader.sql'))
if (events) {
  sql(load('cdc.sql'))
  const admin = new kafkaJs.Kafka({ brokers: ['127.0.0.1:19092'], clientId: 'bootstrap' }).admin()
  await admin.connect()
  try {
    const topics = ['invoices', 'invoice_items', 'products', 'cart_items'].map(
      (name) => `shop.toolshop.${name}`,
    )
    topics.push('qa.replay', 'qa.dead-letter')
    const existing = new Set(await admin.listTopics())
    const missing = topics.filter((name) => !existing.has(name))
    if (missing.length)
      await admin.createTopics({
        waitForLeaders: false,
        topics: missing.map((topic) => ({ topic, numPartitions: 1, replicationFactor: 1 })),
      })
    // A cold KRaft broker acknowledges creation before metadata propagates.
    const deadline = Date.now() + 30000
    while (true) {
      const { topics: metadata } = await admin.fetchTopicMetadata()
      if (
        topics.every((name) =>
          metadata.some(
            (t) => t.name === name && t.partitions.length === 1 && t.partitions[0].leader >= 0,
          ),
        )
      )
        break
      if (Date.now() > deadline) throw new Error('Kafka topic leaders not ready')
      await delay(250)
    }
  } finally {
    await admin.disconnect()
  }

  const url = 'http://127.0.0.1:18083/connectors/toolshop'
  const response = await fetch(`${url}/config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: load('connector.json'),
    signal: AbortSignal.timeout(60000),
  })
  if (!response.ok) throw new Error(`Could not register MariaDB connector: HTTP ${response.status}`)
  const deadline = Date.now() + 90000
  while (true) {
    const res = await fetch(`${url}/status`, { signal: AbortSignal.timeout(5000) })
    if (res.ok) {
      const { connector, tasks } = await res.json()
      if (connector.state === 'FAILED' || tasks.some((t) => t.state === 'FAILED'))
        throw new Error('CDC task failed. Inspect docker compose logs for connect.')
      if (
        connector.state === 'RUNNING' &&
        tasks[0]?.state === 'RUNNING' &&
        sql(
          "SELECT COUNT(*) FROM information_schema.processlist WHERE USER='capture' AND COMMAND='Binlog Dump'",
        ) !== '0'
      )
        break
    }
    if (Date.now() > deadline) throw new Error('Timed out waiting for connector task')
    await delay(500)
  }
  console.log('MariaDB connector task running')
}
