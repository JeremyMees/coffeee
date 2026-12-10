# Security headers from nuxt-security, with its request guards off

Every page rendered on request gets a content security policy with a fresh
nonce, and the usual hardening headers (frame, content type, referrer and
permissions policies, cross-origin opener and resource policies). nuxt-security
sets these for us and puts the nonce on Nuxt's own inline scripts and styles.
Images may come from the app itself, `data:` and `blob:` URLs (photo previews
before upload), and the Vercel Blob photo host.

We turned off the parts that do not fit Coffeee:

- **Rate limiter**: it counts in each serverless instance's memory, so on Vercel
  it limits nothing reliably. Rate limiting belongs in a Vercel Firewall rule.
- **XSS validator**: it rejects any request whose text contains markup, which
  blocks ordinary coffee notes. Vue escapes what it renders, and emails escape
  their values.
- **CORS handler**: the API is only called from the app's own origin.
- **Logger removal**: it would strip the `console.error` calls Vercel logs show.
- **HSTS**: Vercel already sends it.
- **Cross-origin embedder policy**: it would block photos from the Blob host.
- **Subresource integrity**: the files have hashed names already, and the static
  pages below don't need it either.

`upgrade-insecure-requests` is only set on Vercel, so the local and Playwright
builds can run over plain http.

## The static pages use hashes instead of a nonce

Sign-in, sign-up, forgot-password and reset-password are pre-rendered when the
app is built and served from the CDN (issue #116), and so is the app shell every
signed-in page opens from (issue #125,
[ADR 0017](0017-the-signed-in-app-opens-from-a-static-shell.md)), so there is no
request to make a nonce for. For these pages nuxt-security hashes every inline
script while pre-rendering and puts the hashes in `script-src`. It sends the
policy in a `<meta>` tag in the page and, through `ssg.exportToPresets`, as
response headers from Vercel's build output, together with the other security
headers. On every other host, a Nitro plugin from nuxt-security sends the same
headers with the pre-rendered file.

Their `script-src` is `'self'` plus those hashes, set in `routeRules` in
`nuxt.config.ts`, without `'strict-dynamic'`. With a nonce, `'strict-dynamic'`
lets the entry script load the app's other chunks with `import()`. With hashes,
Chrome blocks those imports, even when every script tag carries an `integrity`
attribute: the trust from a hash or an integrity check doesn't pass on to
`import()`. That left two choices: drop `'strict-dynamic'`, or switch
subresource integrity back on and still not cover the lazily loaded chunks. So
the static pages allow scripts from the app's own origin and the hashed inline
ones, and subresource integrity stays off. It would have worked with the service
worker: the precache stores each file under its hashed name, so the bytes it
serves always match the hash in the page.

`nuxt dev` doesn't pre-render, so there are no hashes and `'self'` alone blocks
the inline scripts, and the page never starts. In development these routes keep
the default policy with a nonce, like every other page.

Styles keep `'unsafe-inline'`, as on the other pages. Hashing the inline styles
would switch that off and block the `style` attributes Vue renders, like the
loading bar's.

The e2e test `test/e2e/static-pages.spec.ts` loads each page, also from the
service worker's cache, and fails on any content security policy violation the
browser reports.

The shell reaches Vercel through a rewrite, and Nitro's header routes come after
it, so `nuxt.config.ts` copies the headers nuxt-security writes for `/200.html`
onto the rewrite route. `test/e2e/app-shell.spec.ts` checks the shell's policy
and loads a signed-in page from the service worker without violations.
