# Test strategy

## Risks and evidence

| Risk | Where to test | Observable evidence |
| --- | --- | --- |
| A shopper pays the wrong amount | Browser and API | A known unit price, displayed cart total, persisted line price, quantity and invoice total agree |
| One action creates two orders | Checkout | The confirmation contains the returned invoice number and the new customer's history contains exactly that invoice |
| A rejected operation changes state | API | Re-read the same cart or invoice history after the field error |
| A limit applies only on creation | API | Exercise both add and edit for the single-unit product |
| Two shoppers share state | API | Concurrent writes to two carts followed by independent reads |
| Failure leaves stale results | Browser | Intercept one search, observe empty results, retry against the real service |
| Payment rejection loses the cart | Browser and API | Replace the payment check only, verify the displayed error, unchanged lines and empty invoice history |

## Data and isolation

All writes target the pinned local stack. The database generates new IDs at seed time. A product lookup uses an exact name within a search response. The fixed-price SKU used for checkout has no location or eco discount. Money comparisons for that scenario use integer cents.

The test-scoped request context is shared by the clients in that test. An invoice client holds a single customer's token. The browser receives a cart ID in session storage and, when needed, a token in local storage on the storefront origin. The [seed helper](../src/ui/seed-tab.ts) runs once per tab. Browser sign-in has its own coverage.

The cart fixture releases its ID in a finally block even when a dependent fixture fails. A 404 during teardown is acceptable because checkout can consume the cart. The deletion test itself requires a 204 and a subsequent 404. Registered users cannot delete their own records in this build. Users and invoices live until the disposable stack is removed.

## Diagnosis

For SQL and event checks see [integration test diagnostics](events.md#diagnosis). The standard commands below use the default configuration.

1. Run `docker compose ps` and verify the database, web gateway and UI health checks. If startup fails, inspect `docker compose logs --tail=80` locally.
2. Run the failing project in isolation, for example `npx playwright test --project=firefox -g "Failed payment" --repeat-each=4 --workers=2`.
3. Open `npm run report`. Inspect the failing assertion, DOM snapshot and request order in the retained trace. Keep traces private.
4. Distinguish invalid setup from a product issue. For example, the catalog header reads a cached quantity. Opening the cart first lets the store populate that cache. The test then follows the actual Continue Shopping flow.
5. For a clean database run `npm run shop:down` followed by `npm run shop:up`. Only use this stack for disposable data.

## Boundaries

The payment flow uses the shop's simulated cash-on-delivery method. Two recovery tests use explicit mocks. The remaining scenarios exercise the local application. The suite does not assess live payment providers, shipment processing, visual fidelity or load capacity. The axe scan covers selected control-name rules in the filter panel. A broader accessibility assessment would also need manual keyboard and screen-reader testing.
