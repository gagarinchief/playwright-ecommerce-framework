import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { FullResult, Reporter, TestCase } from '@playwright/test/reporter'

function describeTest(test: TestCase) {
  const outcome = test.outcome()
  const status = outcome === 'expected' ? 'passed' : outcome === 'unexpected' ? 'failed' : outcome
  return {
    title: test.title,
    area: basename(test.location.file, '.spec.ts'),
    project: test.parent.project()?.name ?? 'unknown',
    status,
    duration: test.results.reduce((sum, result) => sum + result.duration, 0),
  }
}

// This is the entire public data model. Keep error text, traces and raw requests local.
export default class SummaryReporter implements Reporter {
  private tests = new Set<TestCase>()
  onTestEnd(test: TestCase) {
    this.tests.add(test)
  }
  onEnd(result: FullResult) {
    const rows = Array.from(this.tests, describeTest)
    const data = {
      status: result.status,
      elapsed: result.duration,
      started: result.startTime.toISOString(),
      rows,
    }
    const template = readFileSync(join(__dirname, 'summary.html'), 'utf8')
    const json = JSON.stringify(data).replaceAll('<', '\\u003c')
    mkdirSync('summary', { recursive: true })
    writeFileSync(
      'summary/index.html',
      template.replace('"__RUN_DATA__"', () => json),
    )
  }
}
