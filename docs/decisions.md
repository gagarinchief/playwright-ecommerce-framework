# Architecture decisions

## 1. Isolate the target with Compose

A shared demo store can change between runs. The local stack fixes application builds by digest and seeds its own database. This costs a Docker download and currently assumes an x86-64 Linux container host. The UI image calls localhost on port 8091. The host UI port is 14200 to avoid common Windows port reservations. The default stack keeps the database internal. The integration overlay exposes it on loopback for the SQL fixtures.

The gateway serves static assets from the PHP image and sends dynamic requests to PHP-FPM. During development the PHP development server intermittently returned extra bytes after a 204. The gateway lets the request client keep strict HTTP parsing.

## 2. Scope mutable state to a test

A single worker account would save login calls. It would also mix invoices from several scenarios and make an exact history assertion unreliable. The buyer fixture registers a unique email and only requests a token when a dependent fixture needs one. Tests that only browse the catalog pay no registration cost.

## 3. Compose pages and inject dependencies

Each page wraps one browser page. Product and catalog pages share a header. A cart line limits queries to the row for a particular product. Direct fixture injection keeps the dependency list in the test signature and avoids a central registry of every page.

## 4. Validate at the HTTP boundary

Each client method submits a complete request. Concurrent operations do not mutate a shared path, body or headers. Zod schemas accept additive fields and enforce the data used by the tests. This is consumer-side validation. A change to an unused field can pass. A complete provider contract would require broader schema checks.

## 5. Separate diagnostic and portfolio reports

Playwright's detailed report keeps failure evidence for local investigation. A separate reporter builds a small allowlisted record for each test. The public template inserts text using DOM text nodes. The CI artifact and opt-in Pages deployment use only this summary. A public reader can see which scenario failed without receiving traces, screenshots, environment variables or request payloads.
