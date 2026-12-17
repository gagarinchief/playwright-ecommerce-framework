# Toolshop QA · Playwright, TypeScript, SQL & Kafka

[UI and API](#run-locally) · [SQL and Kafka](#sql-and-kafka) · [Coverage](#coverage) · [CI/CD](#delivery) · [AI test evaluation](#ai-test-evaluation)

Does the saved invoice match what the shopper saw at checkout? This suite follows a purchase through a locally running [Practice Software Testing](https://github.com/testsmith-io/practice-software-testing) store. The optional integration suite follows the same purchase into MariaDB and Apache Kafka through Debezium change data capture (CDC).

**Start with [checkout across four layers](tests/events/checkout.spec.ts).** A shopper orders one pair of bolt cutters for $48.41. Playwright verifies the receipt, reads the invoice through REST and SQL, then matches its initial insert and final total update in Kafka. The test also waits for the store's queue worker to decrement inventory by exactly one.

The [standard checkout flow](tests/browser/checkout.spec.ts) uses the REST API for setup and verification and runs without Kafka.

![Example of a local Playwright run, grouped by API and browser](docs/run.png)

## Run locally

Use Node.js 24, npm and Docker Compose v2 with Linux containers on x86-64. The first run downloads the application and browser. Keep local ports `14200` and `8091` free. No account or environment file is required.

```sh
npm ci
npx playwright install chromium
npm run shop:up
npm run check
npm test
```

On a minimal Linux machine, install the browser with `npx playwright install --with-deps chromium`. The [storefront](http://localhost:14200) and [catalog API](http://localhost:8091/products) are ready when Compose reports healthy services.

| Command | Scope |
| --- | --- |
| `npm run test:smoke` | Five checks covering catalog, cart, identity and checkout |
| `npm run test:api` | HTTP checks without a browser |
| `npm test` | API and Chromium |
| `npm run test:all` | API once, then browser coverage for Chromium, Firefox and WebKit |
| `npx playwright test --project=chromium -g "Cash on delivery" --headed` | Watch the purchase |
| `npm run report` | Open the detailed local Playwright report |

Install the extra engines with `npx playwright install firefox webkit` before the full run. Each run also writes a standalone, filterable [summary](src/report/summary.ts) to `summary/index.html`. The image above is a recorded example. The local file reflects your latest run.

**After testing**, run `npm run shop:down`. It removes the Compose stack and its disposable volumes, including test accounts and invoices. Run `npm run shop:up` again to start fresh.

## SQL and Kafka

Start from an empty stack. If you already ran the default suite, use `npm run shop:down` first. The integration overlay binds MariaDB, Kafka and Kafka Connect to loopback ports `23306`, `19092` and `18083`. The events profile requires Chromium.

```sh
npm run events:up
npm run test:integration
npm run shop:down
```

For SQL alone use `npm run sql:up` and `npm run test:sql`. To run just the Kafka scenarios against the events stack use `npm run test:events`. See [the event flow](docs/events.md) for message contracts, isolation and replay.

## Coverage

| Suite | Scenarios | Examples |
| --- | ---: | --- |
| [API](tests/api) | 32 | Invoice ownership, pagination, quantity limits, validation, user profiles and rejected invoices |
| [Catalog](tests/browser/catalog.spec.ts) | 7 | Search, price sorting, quantity controls, comparison and cart persistence |
| [Checkout](tests/browser/checkout.spec.ts) | 4 | Invoice reconciliation, quantity changes and sign-in outcomes |
| [Recovery](tests/browser/recovery.spec.ts) | 2 | Search outage and payment rejection with targeted network interception |
| [Accessibility](tests/browser/accessibility.spec.ts) | 2 | Keyboard search and axe checks on filter control names |
| [SQL](tests/sql) | 5 | Physical rows, deletion, rejected writes and cent-level reconciliation |
| [Events](tests/events) | 6 | Ordering, correlation, stock updates, duplicate delivery, restart and quarantine |

**58 distinct scenarios** produce **88 executions** across the two jobs. The default configuration runs 32 API checks once and 15 browser checks on three engines. The integration configuration runs five SQL and six Kafka checks once each.

## How the pieces fit

```mermaid
flowchart LR
  Tests[Playwright specs] --> F[Per-test fixtures]
  F --> Pages[Pages + components]
  F --> Clients[Typed domain clients]
  F --> Data[Customer and address factories]
  Pages --> UI[Angular storefront]
  UI --> API[Laravel API]
  Clients --> API
  Clients --> Contracts[Zod response checks]
  API --> DB[(Disposable MariaDB)]
```

- [Fixtures](src/fixtures/api.ts) own the request context, shopper identity and cart cleanup. [Browser fixtures](src/fixtures/test.ts) expose only the pages each test asks for.
- [Pages](src/ui/pages) compose a shared header and row-scoped cart controls. The test owns the business assertions.
- [Clients](src/api) validate the fields they consume at runtime. Expected failures use the raw request context so tests can inspect status and field-level errors.
- [Factories](src/factories/customer.ts) combine a unique synthetic identity with a valid locality from the store's postcode service. Prices and quantities stay predictable.

Read the [test strategy](docs/strategy.md) for risks, deliberate limits and debugging, or the [architecture decisions](docs/decisions.md) for trade-offs.

## Delivery

The [GitHub Actions workflow](.github/workflows/quality.yml) checks types, formatting and lint rules before running the suite. Pull requests run API and Chromium. Changes to shared source, SQL or Kafka tests, infrastructure, dependencies or runner configuration also trigger the integration job before merge. Pushes to `main` and the daily schedule run all engines and a separate integration job on an isolated runner. Manual runs offer full, integration, smoke and API scopes. A test that passes only on retry fails the CI gate.

The artifacts `toolshop-results` and `toolshop-integration` each contain a single HTML file. Test titles, area, project, outcome and timing are included. Keep titles free of personal data. Full local traces may contain synthetic credentials and request bodies.

Optional deployment uses GitHub Pages. Select GitHub Actions as the Pages source, then set the repository variable `PUBLISH_SUMMARY` to `true`. Only a successful push to `main` deploys the standalone summary. Leave the variable unset to keep deployment disabled.

## AI test evaluation

[AI Quality Engineering](https://github.com/gagarinchief/ai-quality-engineering) is the companion project. Two agents design and automate ten cart scenarios. It reuses this suite's typed product and cart clients. Each generated test can run against the same disposable Toolshop API as the [handwritten cart tests](tests/api/carts.spec.ts).

**Why check the generated tests?** The first version of one test added a Thor Hammer and checked that the cart held one. It passed even when a faulty store allowed a second hammer. The improved version attempts the duplicate add, checks HTTP 400 and reads the cart again to confirm the quantity stayed at one.

The companion evaluates these tests against ten controlled defects in its own local HTTP service. The command below checks compatibility with the actual Toolshop API. The existing UI, API, SQL and Kafka suites run independently and their coverage totals exclude these ten scenarios.

With both repositories checked out side by side, start here with Node.js 24 and Docker running.

```sh
npm run shop:up
cd ../ai-quality-engineering
npm ci
npm run verify:companion
npm run image
npm run test:toolshop
# Open runs/toolshop/index.html
cd ../playwright-ecommerce-framework
npm run shop:down
```

The check uses recorded model responses and needs no model credentials. The last command removes the disposable store and its volumes.

## Scope and credits

The Compose file pulls digest-pinned Testsmith Sprint 5 images for a private, disposable test target. The store is third-party software subject to [its own license](https://github.com/testsmith-io/practice-software-testing/blob/d397d9c627691b186497e218436934c196288059/LICENSE). This repository contains the automation and infrastructure configuration. It does not redistribute the application or deploy it to Pages.

The approach draws on Bondar Academy's examples of [API fixtures](https://github.com/Bondar-Academy/playwright-api-testing-framework), [hybrid tests](https://github.com/Bondar-Academy/playwright-conduit-lessons) and [page objects](https://github.com/Bondar-Academy/playwright-playground-lessons).
