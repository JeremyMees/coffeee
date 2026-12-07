# The signed-in app opens from a static shell

Opening the app was slow because a function rendered every signed-in page. On a
cold start it took 2.5–3 seconds to boot before it could answer. The service
worker fetched pages network-first and gave up after 3 seconds, so 14 of 31
shelf page loads in the baseline hit that timeout: once on the `/` redirect and
again on the shelf page. The server render itself showed only the layout and
skeletons, because sections load in the browser
([ADR 0009](0009-pages-load-per-section-in-the-browser.md)) and per-person data
comes from the device
([ADR 0016](0016-per-person-data-is-kept-on-the-device.md)). So the function did
nothing a static file couldn't.

Now no signed-in page is rendered on the server. Every page except the four
pre-rendered sign-in pages has `ssr: false` in `routeRules`, and the build
pre-renders one empty app shell, `/200.html`. Nuxt renders that path without
server rendering, so the shell is the HTML head, the scripts and an empty
`<div id="__nuxt">`. The browser renders the page from the URL.

## How a page is served

- **Vercel.** After the bot routes and the signed-out redirects of
  [ADR 0014](0014-signed-out-visitors-skip-the-page-render.md), a route from
  `appShellEdgeRoute` in `shared/utils/app-shell.ts` rewrites every page path
  without a dot outside `/api/`, `/_` and the sign-in pages to `/200.html`. The
  CDN serves it, so opening a signed-in page starts no function. Only `/api`
  calls do. Invite links go to the shell too.
- **The service worker.** The shell is in the precache, and `navigateFallback`
  answers every navigation from that copy, except `/api/`, `/_`, files and the
  sign-in pages (`appShellFallbackDenylist`). The installed app opens without
  waiting on the network, and the 3-second network-first timeout now only
  applies to the sign-in pages. Workbox globs the files before the shell is
  pre-rendered, so the shell is added with `additionalManifestEntries` and a new
  revision for every build.
- **Other hosts**, like the e2e server: Nitro renders the same shell for each
  request, because of `ssr: false`, until the service worker takes over.
- **Unknown paths** get the shell too, and the router shows the app's 404 page.

## Who is signed in

The shell can't ask the server who is signed in before it is sent, so the
browser keeps the signed-in user next to its saved queries, in the same
IndexedDB store (`saveSignedInUser`). A client plugin saves the user whenever it
changes, including changes made in place, like a new shelf.

When the app opens, the route middleware takes the saved user and restores the
saved queries before the first page renders, then checks the session with
`/api/me` in the background (`checkSession`):

- The session is fine: the fresh user replaces the saved one, and saved data of
  shelves the user has since left is dropped.
- A 401: the device is wiped and the app opens sign-in, with the page it was on
  as `redirect`.
- No answer, or a server error: the saved user stays, so the app works offline.
- Someone else is signed in now: the device is wiped, the new user is saved and
  the app reloads.

A shelf that isn't in the saved user waits for that check before it says the
shelf doesn't exist, in case it was joined on another device. The sign-in pages
never trust the saved user: they ask `/api/me` before they send anyone into the
app. Without a saved user, the middleware waits for `/api/me` as before.

Restored queries are marked stale once when the app opens, so each one refreshes
in the background the first time a page uses it. Without that, data saved under
5 minutes ago would stay on screen without a refresh, even when a change made
just before closing the app hadn't been saved yet.

## Consequences

- Opening `/` sends the browser straight to the last shelf, without a redirect
  from the server.
- The coffee, shelf coffee and roaster pages no longer wait for their data. They
  show saved data or skeletons, and a missing coffee or roaster shows the 404
  page once its request fails.
- Dates and numbers always follow the browser's languages, since nothing is
  formatted on the server.
- The shell gets the hash-based content security policy of the static pages
  ([ADR 0012](0012-security-headers-from-nuxt-security.md)). On Vercel the
  rewrite route carries the headers nuxt-security writes for `/200.html`,
  because the header routes Nitro writes come after the rewrite and don't apply
  to it.
- The shell's public runtime config is fixed at build time. A `NUXT_PUBLIC_`
  value given only to the functions never reaches the browser. The Sentry DSN
  was missed this way for the first week, so the deploy workflow gives every
  public value to the build as well, and a test checks it.
- Vue Query no longer dehydrates anything for the browser, because no page with
  data is server-rendered.
- A session revoked on another device shows the saved data until `/api/me`
  answers, which takes one request.
- Nitro still builds functions for the page routes. On Vercel the rewrite runs
  first, so they are never called.

## Considered

- **Keeping server rendering behind a CDN cache.** Pages are per person, so the
  CDN can't share them, and a cache per cookie gives nothing on a cold start.
- **Waiting for `/api/me` before showing anything.** It would keep the slowest
  part of opening the app, a cold function, in front of the first paint.
- **The full SPA mode (`ssr: false` for the whole app).** The sign-in pages
  would lose their pre-rendered HTML and the hash-based policy that comes with
  it.
