# Toolshop checkout · Playwright & TypeScript

Does the saved invoice match what the shopper saw at checkout? This suite follows a purchase across the browser and the REST API of a locally running [Practice Software Testing](https://github.com/testsmith-io/practice-software-testing) store.

**Start with the [checkout test](tests/browser/checkout.spec.ts).** It prepares a two-unit cart and a new buyer through HTTP, checks the price in the browser, confirms cash on delivery and reads the invoice back by ID. A second query checks that the buyer received exactly one invoice.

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

## Coverage

| Suite | Scenarios | Examples |
| --- | ---: | --- |
| [API](tests/api) | 31 | Pagination, quantity limits, validation, user profiles and rejected invoices |
| [Catalog](tests/browser/catalog.spec.ts) | 7 | Search, price sorting, quantity controls, comparison and cart persistence |
| [Checkout](tests/browser/checkout.spec.ts) | 4 | Invoice reconciliation, quantity changes and sign-in outcomes |
| [Recovery](tests/browser/recovery.spec.ts) | 2 | Search outage and payment rejection with targeted network interception |
| [Accessibility](tests/browser/accessibility.spec.ts) | 2 | Keyboard search and axe checks on filter control names |

The full suite has **46 distinct scenarios**. Running the 15 browser scenarios on three engines gives **76 executions** including the 31 API checks. Use `npx playwright test --list` to see the current inventory.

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

The [GitHub Actions workflow](.github/workflows/quality.yml) checks types, formatting and lint rules before running the suite. Pull requests run API and Chromium. Pushes to `main` and the daily schedule run all engines. Manual runs offer full, smoke and API scopes. A test that passes only on retry fails the CI gate.

The artifact `toolshop-results` contains a single HTML file. Test titles, area, project, outcome and timing are included. Keep titles free of personal data. Full local traces may contain synthetic credentials and request bodies.

Optional deployment uses GitHub Pages. Select GitHub Actions as the Pages source, then set the repository variable `PUBLISH_SUMMARY` to `true`. Only a successful push to `main` deploys the standalone summary. Leave the variable unset to keep deployment disabled.

## Scope and credits

The Compose file pulls digest-pinned Testsmith Sprint 5 images for a private, disposable test target. The store is third-party software subject to [its own license](https://github.com/testsmith-io/practice-software-testing/blob/d397d9c627691b186497e218436934c196288059/LICENSE). This repository contains the automation and infrastructure configuration. It does not redistribute the application or deploy it to Pages.

The approach draws on Bondar Academy's examples of [API fixtures](https://github.com/Bondar-Academy/playwright-api-testing-framework), [hybrid tests](https://github.com/Bondar-Academy/playwright-conduit-lessons) and [page objects](https://github.com/Bondar-Academy/playwright-playground-lessons).
