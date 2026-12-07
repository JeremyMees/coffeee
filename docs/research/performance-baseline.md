# Performance baseline

Date: 2026-11-28

The numbers every change under issue #113 is compared against, where they come
from and how to measure them again. Nothing here has been changed by those fixes
yet, except where a section says so.

## Sources

- **Sentry**: organisation `kees`, project `coffeee`. Page loads, navigations
  and API transactions with their spans, last 30 days up to 28 November 2026.
- **Vercel Usage page** (team `lilmees`, Hobby plan): Active CPU, function calls
  and limits per project, last 30 days.
- **Vercel API and CLI**: CDN request records through `vercel logs requests`.
  Hobby keeps only the last 12 hours of them; anything older needs Observability
  Plus.

## Speed (Sentry, last 30 days)

79 page loads, 171 navigations and about 1,235 API calls, almost all from one
shelf.

| Measure                                         | Value                                          |
| ----------------------------------------------- | ---------------------------------------------- |
| Cold open, time to first byte                   | about 6.1 s                                    |
| Cold open, fully loaded                         | 8–11 s (shelf page load p75 8.3 s, p95 11.1 s) |
| Warm open, time to first byte                   | 150–400 ms                                     |
| Shelf page loads hitting the 3 s worker timeout | 14 of 31                                       |
| API calls                                       | p50 97 ms, p75 212 ms, p95 2.75 s              |
| API calls over 1.5 s                            | 8.4%, nearly all cold starts                   |
| Cold start before the first span                | 2.3–3.9 s                                      |
| First database connection while Neon wakes      | 0.5–1.9 s                                      |
| Requests opening a new connection               | 48% (p50 93 ms)                                |
| A single query                                  | p50 10.6 ms, p95 38 ms                         |

- The coffee detail runs 9 parallel queries, each on its own connection. The
  session check is 2 queries one after another, and it runs 4 times when a
  coffee page opens. That page also fetches the coffee detail twice.
- Routes by total server time: current stock, coffee detail, unread
  notifications count, library, grind settings.
- Queries per request, counted on PGlite by
  `test/unit/server/api/query-budgets.test.ts`: library 6 (15 with a search),
  catalog 6 (15 with a search), current stock 6, coffee detail 13 from the
  catalog and 14 from the shelf, the shelf's roasters 4, `/api/me` 3.

## Cost (Vercel, last 30 days)

| Measure        | Value                                                                     |
| -------------- | ------------------------------------------------------------------------- |
| Active CPU     | 2 h 21 min, 73% of the team's 3 h 13 min; Hobby's limit is 4 h a month    |
| Per day        | peak about 10 min around 8 November, about 3 min now                      |
| Per call       | close to 1 s on average; a cold start 0.8–1.0 s, a warm sign-in 30–190 ms |
| Cold boot      | 2.5–3 s                                                                   |
| Function calls | about 534 a day (5–16 November), about 115 a day (25–27 November)         |
| Memory         | 4% of the provisioned limit                                               |

The drop in function calls came from the edge redirect for signed-out visitors
(ADR 0014).

## Bots

From the issue's 12-hour sample: about half of all function calls came from
bots. 88 sign-in renders, 79 of them flagged as bots; 69 scanner requests for
paths the app doesn't have; and a `sitewatch/1.0; contract-address monitor`
crawler loading the whole site about every 36 minutes, a third of all requests.

A second 12-hour sample, taken on 28 November up to 14:02 UTC, before the bot
rules of issue #115 went live: 2,949 CDN requests.

- `sitewatch` made 814 of them: 757 static files, 19 function calls, 19 edge
  redirects and 19 apex-to-www redirects. It loads `/` and every `_nuxt` chunk
  each time.
- 409 requests were scanners. 64 of them still started a function (of 556
  function calls in the sample), because their path has a dot and the edge
  redirect leaves those alone: `/wp-sitemap-users-1.xml`, `/author-sitemap.xml`,
  `/sitemap.xml`, `/sitemap_index.xml`, `/readme.html`,
  `/wp-json/oembed/1.0/embed`, `/wp-json/webmention/1.0`,
  `/index.php/wp-json/wp/v2/users`, `/llms.txt` and the
  `/apple-touch-icon(-precomposed).png` guesses.
- The other 345 did not: 331 got the edge redirect to sign in and 14 got the
  apex-to-www redirect: `/wp-json/…`, `/wp-admin/…`, `.php` paths, `/feed/`,
  `/rss/`, `/graphql`, `/api/graphql`, `/backup/`, `/v2/`.

Since #115, those paths get a 404 and `sitewatch` gets a 403 at the edge; see
ADR 0014. Checked on production after the same deploy: `/.env`, `/readme.html`,
`/api/graphql` and `/feed/` answer `404` with `x-vercel-id: cdg1::…`, which
names no function region, so no function started. `sitewatch` gets a `403`.

## Region

The functions ran in `cdg1` (Paris) while Neon runs in AWS eu-central-1
(Frankfurt). The function region is set to `fra1` in the Vercel dashboard
(Settings → Functions), not in code.

Since the production deploy of 28 November 2026 at 14:21 UTC (commit `156955f`),
responses carry `x-vercel-id: cdg1::fra1::…`: the edge in Paris answers, and the
function runs in Frankfurt.

## Cold start (issue #122)

Measured 29 November 2026 on an Apple M4 Pro with Node 24.22.1, so the absolute
numbers are about five times smaller than on Vercel. Compare them with each
other, not with the Vercel ones above.

`pnpm boot-time` builds the Vercel output and starts
`.vercel/output/functions/__fallback.func` in a fresh Node process, the way a
cold function does: it imports `index.mjs`, puts the handler behind an HTTP
server and sends one `GET /api/me` without a session cookie. That request checks
the session, which nearly every API request does, and answers `401`. `--files`
lists what loads for that boot and request, and `--modules` times each package
on its own. The README lists the options.

### Before

Medians of 20 boots, in milliseconds:

| Measure                 | Wall | CPU |
| ----------------------- | ---- | --- |
| Import the server       | 535  | 696 |
| First request           | 28   | 31  |
| Boot and first response | 577  | 753 |

Booting and answering loaded 1,896 files. The heaviest packages:

| Package                                                   | Files | KB    | Import on its own, CPU ms |
| --------------------------------------------------------- | ----- | ----- | ------------------------- |
| `@sentry/*` and `@opentelemetry/*`                        | 619   | 2,981 | 157 for `@sentry/node`    |
| `better-auth`, `kysely` and `@better-auth/core`           | 541   | 1,989 | 144 for `better-auth`     |
| `@vercel/blob`, `undici`, `@vercel/oidc`, `@vercel/cli-*` | 118   | 1,098 | 63                        |
| `zod`                                                     | 104   | 872   | 25 for `zod/mini`         |
| `drizzle-orm` and `pg`                                    | 122   | 341   | 215                       |
| `sharp` and `@img/colour`                                 | 16    | 268   | 32                        |
| `web-push`, `asn1.js` and `bn.js`                         | 22    | 153   | 34                        |

The server's own code is one 700 KB file, `chunks/nitro/nitro.mjs`.

The import times overlap, because packages share dependencies. `better-auth`
always loads its `kysely` adapter, even with the Drizzle adapter.

The email templates and the Notion import were already off the boot path: the
compiled templates are server assets read on demand, and the Notion task only
exists in development.

### What changed

`web-push`, `sharp` and `@vercel/blob` are imported inside the functions that
use them, so only a push, a photo or a logo upload loads them. Everything else
on the list is needed to check the session or reach the database, which nearly
every cold request does.

### After

| Measure                 | Wall | CPU |
| ----------------------- | ---- | --- |
| Import the server       | 465  | 580 |
| First request           | 36   | 72  |
| Boot and first response | 515  | 674 |

1,542 files, 354 fewer. Boot and first response is 11% faster and uses 10% less
CPU.

The first request looks dearer because work the import used to wait for now
finishes during it. With a 500 ms pause after the import, the first request
takes about 37 ms CPU and a warm one 4–8 ms, as before. A warm instance pays the
import of `web-push` (about 34 ms CPU) the first time it sends a push, and of
`sharp` and `@vercel/blob` (about 95 ms) the first time someone uploads a photo
or logo. Before this change, every cold start paid all of it.

### Sentry

Sentry is the largest cost left. A build without `@sentry/nuxt` boots and
answers in 398 ms wall and 531 ms CPU, against 522 and 684 with it: about 22%.
We keep it at boot, because loading it only on an error would drop the server
traces and database spans these numbers come from.

With Sentry, the import also takes longer than it needs to. Sentry wraps each
server middleware with an import from `#imports`, Nitro's barrel of every
auto-import, so all of `server/utils` and its packages end up in the boot chunk
(`chunks/nitro/nitro.mjs`, 700 KB). Importing the wrapper from its own file
halves that chunk and the import takes 194 ms. But the first request then loads
the same packages, and boot and first response stays the same (566 ms), so we
left it as it is.

## Session cookie cache (issue #119)

The session check used to be two queries one after another, and the app ran it
on every request. Better Auth now keeps the session in a signed cookie for an
hour instead of 5 minutes. Within that hour, a request without admin powers
makes no session queries; `test/unit/server/utils/session.test.ts` counts them.
Admin routes, admin edits and the profile page still make the two queries.

## Coffee page (issue #117)

The coffee detail ran 10 queries in parallel, each on its own connection: the
coffee, its 8 description lists and whether the viewer may delete it. It is now
one query, with each list as a JSON subquery. Both detail routes make 1 query
besides the session and shelf checks; their budgets went from 13 and 14 to 3
and 4.

Timed on local Postgres with a fresh `pg` pool per request, median of 40, the
`Server-Timing` of the lookup itself:

| Measure            | Before                          | After                       |
| ------------------ | ------------------------------- | --------------------------- |
| New connections    | `db;dur=60.7;desc="10 queries"` | `db;dur=5.8;desc="1 query"` |
| Connections reused | `db;dur=7.2;desc="10 queries"`  | `db;dur=0.8;desc="1 query"` |
| Connections opened | 10                              | 1                           |

Locally a connection is almost free, so the wall time barely changes there (7.4
ms against 6.1 ms). In production each new connection took p50 93 ms.

The shelf coffee page also asked for its grind settings, grinders, brew methods
and purchases only after the coffee detail had arrived, because those sections
are child components that mount once the page has the coffee. In one Sentry
trace they started 4.5 s late. The page now starts them in its own setup, with
the verdict, reviews and roaster. The catalog coffee page already did.

The detail is still fetched again after finishing or buying a bag, because
whether you may delete a coffee depends on who bought it. On a first load, the
server renders the page with the coffee detail and the other sections start in
the browser after that, so they wait for the server render.

## Shelf lists (issue #118)

A library or catalog page used to load every origin into the app to match a
search against their names, then read the page of coffees, then their flavor
notes and origins, then the matches in each described field: one query per
field, one after another. Current stock read its coffees, then their flavor
notes, then their origins.

Each of these routes is now one query. A coffee's origins, flavor notes and
search matches are JSON subqueries in it, and every match comes from one
`union all`, ordered origins first and then by field and position, as before.
Origins are matched in SQL on a new `origin.nameKey` column, filled by migration
`0025` with the same key the app uses for every other list, so "curacao" finds
Curaçao. The origin filter options and the roaster search use that column too;
they used `lower(name)`, which missed accents. Budgets went from 6 (15 with a
search) to 4 for the library and catalog, and from 6 to 4 for current stock: the
session, the shelf and the list.

Timed on local Postgres for a shelf with 83 coffees, median of 40, the
`Server-Timing` of the list itself:

| Route           | Before, new connection          | After, new connection       | Before, reused                 | After, reused               |
| --------------- | ------------------------------- | --------------------------- | ------------------------------ | --------------------------- |
| Library         | `db;dur=8.6;desc="3 queries"`   | `db;dur=7.0;desc="1 query"` | `db;dur=2.8;desc="3 queries"`  | `db;dur=2.2;desc="1 query"` |
| Library, search | `db;dur=11.9;desc="12 queries"` | `db;dur=8.6;desc="1 query"` | `db;dur=4.1;desc="12 queries"` | `db;dur=3.0;desc="1 query"` |
| Current stock   | `db;dur=5.0;desc="3 queries"`   | `db;dur=5.0;desc="1 query"` | `db;dur=1.1;desc="3 queries"`  | `db;dur=0.7;desc="1 query"` |

These queries ran one after another on one connection, so in production each one
saved is a round trip to Neon, at p50 10.6 ms a query.

## Unread count (issue #121)

The unread notifications count was fetched every 60 seconds while the app was
open: 60 function calls an hour for each open app. It now refreshes when the app
comes back into view, when a push arrives while the app is open, and every 5
minutes as a fallback that only runs while the app is in view. At most 12 calls
an hour for an app left open and in view, and none while it's hidden.

The service worker in `public/sw-push.js` tells every open window that a push
arrived with a `push-arrived` message; `usePushArrival` runs a callback when one
comes in, so other data can refresh on a push the same way.

## Fresh for five minutes (issue #124)

Data counted as fresh for one minute, so coming back to the app or opening a
page after a minute refetched every query on it. It now counts as fresh for 5
minutes (`staleTime` in `app/plugins/vue-query.ts`); queries with a longer time,
like the lists and brew methods, keep theirs. Coming back within 5 minutes sends
no requests.

A shelf member's change still shows up quickly: a push about a shelf carries its
`shelfId`, the service worker passes it on in the `push-arrived` message, and
`useShelfRefresh` refreshes every query under `['shelves', shelfId]` in each
open window. Without a push, for someone who turned it off or never allowed it,
the change shows when the app opens or within 5 minutes. Your own changes still
show at once through `useChanged`.

## Static app shell (issue #125)

Signed-in pages were rendered by a function, and a cold start took 2.5–3 s to
boot before it answered. The service worker waited up to 3 s on the network for
every page, and 14 of 31 shelf page loads hit that timeout. Now the CDN serves
one static shell, `/200.html`, for every signed-in page, and the service worker
opens the app from its own copy without waiting on the network. Opening the app
starts no function; only `/api` calls do. See ADR 0017.

## Idle connections (issue #120)

About half of production requests opened a new database connection. `pg` closes
a connection after 10 seconds idle by default, so a request that came more than
10 seconds after the last one on a warm instance connected again. The pool in
`server/utils/db.ts` now keeps idle connections for 60 seconds.

### Does an idle connection keep Neon awake?

Neon's docs don't say. They say the compute suspends after 5 minutes of
inactivity and that "each connection resets the scale to zero timer", but not
whether a connection that stays open and idle counts as activity.

Measured on 29 November 2026 on a throwaway branch of the production project
(free plan, 5-minute suspend), deleted afterwards. Three connections through the
`-pooler` host ran `select 1` and then stayed open and idle: two in a `pg` pool
with no idle timeout, one plain `pg` client. The compute's state came from the
Neon API every 20 seconds, which doesn't wake it.

- The compute went from `active` to `idle` about 5.5 minutes after the last
  query, with all three connections still open. Idle connections through the
  pooler don't keep it awake, so they don't use up the 100 CU-hours.
- The suspend closed the plain client's socket ("Connection terminated
  unexpectedly").
- The pool didn't notice. A query on one of its old idle connections after the
  suspend hung for 40 seconds and failed with `read ETIMEDOUT`.

So the pool must close idle connections before Neon can suspend, and the idle
timeout has to stay well under 5 minutes. It does while the instance is warm.
`attachDatabasePool` from `@vercel/functions` keeps the instance awake with
`waitUntil` for the idle timeout plus 100 ms after each query, so the pool's
timer closes the connections before the instance suspends. A suspended instance
holds no connections.

### Cost

That `waitUntil` means each instance stays up to 60 seconds after its last
query, instead of 10. Vercel bills provisioned memory while an instance is up,
and memory was at 4% of the Hobby limit in the baseline. Check it on the Usage
page after a week.

### After

To be measured in Sentry once this has been in production for a week: the share
of API requests that open a new connection, against 48% in the baseline.

## Measured again (issue #126)

Measured on 7 December 2026, for the week since the static shell went live:
release `c8185a4`, deployed 30 November 2026 at 10:21 UTC, up to 7 December at
08:00 UTC, about 6.9 days.

### What Sentry shows

| Measure                     | Baseline, 30 days       | 30 November – 7 December         |
| --------------------------- | ----------------------- | -------------------------------- |
| Page loads                  | 79                      | none recorded                    |
| Navigations                 | 171                     | none recorded                    |
| API calls traced            | about 1,235             | 2 sampled, about 20 extrapolated |
| Shelf page loads over 3 s   | 14 of 31                | can't be measured                |
| API p50 / p75 / p95         | 97 ms / 212 ms / 2.75 s | too few to tell                  |
| Requests opening connection | 48%                     | too few to tell                  |

The browser stopped reporting. The shell and the sign-in pages are pre-rendered,
so their runtime config is the one the build had, and the deploy workflow gave
`NUXT_PUBLIC_SENTRY_DSN` to the functions only (`--env`), not to the build. The
pages on production carried `sentry:{dsn:""}`, so the browser SDK loaded but
sent nothing. A headless Chrome on production confirmed it: no request to
Sentry. The sign-in pages lost their traces when they became static (29
November), and every page lost them with the shell.

Without browser traces, API calls carry no `sentry-trace` header, so the server
samples them at its own 10% instead of following the browser's 100%. That is why
only 2 API transactions were kept.

The last browser traces came from release `ae196aa`, the build from before the
#113 changes that installed apps still ran from their service worker, up to 29
November at 19:23 UTC.

### What Vercel shows

Not measured. This machine has no Vercel login or token, and the Usage page and
`vercel logs requests` both need one. Active CPU, function calls, cold boots and
memory, including the memory check from the idle connections section, are still
open.

### Fix

The deploy workflow now passes `NUXT_PUBLIC_SENTRY_DSN` to the build as well
(`--build-env`), and `test/unit/github/deploy-workflow.test.ts` fails if any
public value the functions get is missing from the build. After the next
production deploy, the shell should carry the DSN:

```bash
curl -s https://www.coffeee.app/200.html | grep -o 'sentry:{dsn:"[^"]*"'
```

### Decision

Postponed. One week of data was lost to the missing DSN, and the Vercel numbers
couldn't be read, so there is nothing yet to weigh a server cache against. What
is known points away from one: opening the app no longer starts a function, the
coffee detail and shelf lists are one query each, and per-person data is read
from the device first. Measure again a week after the fix is deployed, with a
Vercel token, and decide then.

## Measuring again

- **Browser reporting**: before reading any browser numbers, check that the
  shell carries the Sentry DSN, with the `curl` above.
- **Region**:
  `curl -s -o /dev/null -D - https://www.coffeee.app/sign-in | grep x-vercel-id`.
  The last region before the request id is the one the function ran in.
- **Speed**: in Sentry, open Insights → Frontend for page loads and navigations,
  and Insights → Backend for the API transactions. Filter on the production
  environment and the same 30-day window, and compare the same percentiles. Open
  a few slow transactions to see their spans.
- **Database work per request**: the `Server-Timing` header on every API
  response, and the budgets in `test/unit/server/api/query-budgets.test.ts`. See
  the README.
- **Active CPU and function calls**: the Vercel Usage page for the team,
  filtered to the `coffeee` project, over the last 30 days.
- **Bots**: the last 12 hours of CDN requests, with a token from
  vercel.com/account/tokens:

  ```bash
  VERCEL_TOKEN=… npx vercel logs requests --scope lilmees -p coffeee \
    -e production --since 719m -n 10000 --json > requests.jsonl
  ```

  Each line has `requestPath`, `httpStatus`, `pathType` (`streaming_func` means
  it started a function, `static` and `redirect` did not) and `clientUserAgent`.
