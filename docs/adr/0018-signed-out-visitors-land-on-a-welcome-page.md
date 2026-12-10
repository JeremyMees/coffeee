# Signed-out visitors land on a welcome page

On 10 December 2026 a friend opening coffeee.app on a Telenet connection got
Telenet's "this site isn't safe" page instead of the app. VirusTotal found
nothing: 0 of 93 vendors flagged `https://www.coffeee.app/`. What it did tag was
`password-input` and `external-resources`. The domain was registered on 3
November 2026, and `/` sent every signed-out visitor straight to the sign-in
form. A five-week-old domain whose only public page asks for a password is the
pattern phishing filters score highest, so Telenet's own heuristics most likely
blocked it.

Signed-out visitors to `/` now land on `/welcome`, a public page that says what
Coffeee is, that it is invite-only and what it stores about visitors, with links
to sign in and sign up. It has no form. Every other signed-out page request
still goes to `/sign-in` with the page as `redirect`, and the `/?add=coffee`
shortcut keeps its redirect too.

`/welcome` is one of the static public pages in `shared/utils/sign-in.ts`, so it
is pre-rendered and served from the CDN like the sign-in pages (ADR 0014), left
out of the app shell and the service worker fallback (ADR 0017), and listed in
`public/sitemap.xml`. `signInFor('/')` returns it, which covers the edge route,
the Nitro middleware and the route middleware at once. Like the sign-in pages,
it sends a visitor who is signed in into the app.

## Considered Options

- **Show the welcome page on `/` itself**: `/` is the signed-in library, served
  from the static app shell at the edge and by the service worker, and it is the
  installed app's `start_url`. Rewriting a signed-out `/` to the welcome HTML
  would keep the URL, but the page would hydrate as the library route and the
  route middleware would move it to `/welcome` anyway. Rendering the welcome
  content from the library page would put it in the shell, which has no content
  until JavaScript runs, so filters reading the HTML would still see nothing.
- **Only report the false positive to Telenet**: still worth doing, but it fixes
  one filter, and the next one would score the bare sign-in form the same way.

## Consequences

- A signed-out visitor to `/` makes one more click to reach the sign-in form.
- After signing out, the app still goes to `/sign-in`.
