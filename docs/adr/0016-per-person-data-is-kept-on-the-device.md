# Per-person data is kept on the device

Opening the app showed skeletons until every section had asked the server for
its data again, even when nothing had changed since the last visit. On a cold
start that took seconds. Per-person data must never be cached on the server (see
issue #113), so the app keeps it in the browser instead.

Vue Query's cache is saved to IndexedDB with TanStack's
`@tanstack/query-persist-client-core` and read back when the app opens. A
section with saved data shows it at once, and Vue Query refreshes it in the
background when it is stale, as in
[ADR 0009](0009-pages-load-per-section-in-the-browser.md): the content stays on
screen while the refresh runs.

## How it works

- Each user has one entry in the `users` store of the `coffeee-saved-queries`
  database, keyed by their id, through `idb-keyval`.
  `app/utils/saved-queries.ts` saves and restores it;
  `app/composables/useSavedQueries.ts` connects it to the app.
- The route middleware restores the entry before the first page renders, for the
  user saved on the device, or for the one `/api/me` names when none is saved
  ([ADR 0017](0017-the-signed-in-app-opens-from-a-static-shell.md)). Only the
  pre-rendered sign-in pages are hydrated, and there it waits until hydration is
  done.
- Restored queries are marked stale once, so each refreshes in the background
  the first time a page uses it.
- The signed-in user is saved under the key `signed-in` in the same store, so
  the app knows whose entry to restore without asking the server first.
- A change to the cache is saved within a second, all at once. Successful
  queries are saved; failed or pending ones, changes and the queries listed
  below are not.
- Vue Query keeps a query in memory for a day after nothing uses it any more,
  instead of five minutes. A query dropped from memory is also dropped from the
  device on the next save, so with five minutes a quick look at a coffee would
  have pushed the Stock out of the saved copy.

## How long saved data lasts

- Saved data older than 30 days is discarded: the whole entry when it was last
  saved more than 30 days ago, and each query when it was loaded more than 30
  days ago.
- Saved data is discarded when the shape of the API responses changes. At build
  time `modules/response-fingerprint.ts` uses the TypeScript compiler to write
  out the response type of every `GET` route in `server/api` as plain text,
  field by field, and hashes it together with the migration journal in
  `server/db/migrations/meta/_journal.json`. The hash goes into the app config
  as `responseFingerprint` and becomes Vue Query's `buster`: a restore with a
  different fingerprint throws the saved entry away. A deploy that changes
  neither a response type nor the schema keeps the data. The dev server uses a
  new fingerprint every time it starts, and the tests use `test`.

## When saved data is wiped

- **Signing out and deleting the account.** `forgetCurrentUser` clears Vue
  Query's cache in memory and wipes the device.
- **Any 401 response.** A query or a change refused with a 401, or a 401 for
  `/api/me` in the route middleware or the session check behind a saved user,
  wipes the device, the saved user included.
- **Leaving or deleting a shelf** drops every query of that shelf, and the next
  save leaves it out.
- **Being removed from a shelf.** `/api/me` reads the shelves from the database
  when the app opens. Saved queries for a shelf the saved user had and the fresh
  one doesn't are dropped once `/api/me` answers.

Wiping clears the entries of every user on the device, not only the current one.

## What is saved

Saved, because a page shows them when it opens and they belong to the signed-in
user or their shelves:

- Shelf data: Stock, the Library (both the pages and the grid), the catalog side
  of the Library, the shelf's roasters, a coffee on a shelf with its purchases
  and grind settings, the shelf's grinders, members and pending invites.
- Coffees and roasters: a coffee, the user's verdict, the reviews, its roaster
  and the shelves it is on, a roaster, and the brew methods.
- The user: their profile stats, the shelves they own, their notifications, the
  unread count, and their email and push choices.

Not saved, marked with `notSaved` where the query is defined:

- **Searches**: the shared list searches (`useListSearch`), the filter options
  (`useFilterOptions`) and the coffee match while typing a new coffee
  (`useCoffeeMatch`). They change with every keystroke, so a saved copy would
  rarely be used again and would only grow.
- **Filter labels** (`useFilterLabels`). They never go stale on their own, so a
  saved copy would show an old name for a renamed roaster for up to 30 days.
- **The invite link** (`useInviteLink`). It is opened before signing in and
  already forgets itself as soon as it is closed.
- **Admin data**: the admin lists (`useAdminEntries`) and the pending invites
  (`useInvites`). Only admins see them, and a saved copy would outlive a removed
  admin role.

## Considered

- **`experimental_createQueryPersister`**, which saves each query on its own
  when it fetches. It is still marked experimental, it restores a query only
  once that query runs instead of before the page renders, and wiping a user's
  data would need to list every key in storage.
- **The `clientPersister` option of `VueQueryPlugin`**. It starts when the
  plugin is installed, before the app knows who is signed in, so it cannot pick
  the right user's entry.
- **A Workbox runtime cache for `/api/` in the service worker.** It keeps
  responses in Cache Storage by URL, with no notion of a user, and the page is
  not told when a background refresh brings newer data, so it would show the
  fresh data only on the next request.

## Consequences

- A session revoked on another device keeps its saved data on this one until the
  next 401.
- Someone removed from a shelf while the app is open keeps that shelf's saved
  data until the app opens again and `/api/me` answers.
- Data refreshes when it is older than its stale time, 5 minutes by default, and
  a push about a shelf refreshes that shelf's data in every open window (issue
  #124).
- The Nuxt tests run on `fake-indexeddb`, and `test/nuxt/setup.ts` wipes the
  device after every test.
