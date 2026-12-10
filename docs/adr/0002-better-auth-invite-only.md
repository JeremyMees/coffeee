# Better Auth with Google and passkeys, invite-only

Each user has their own private purchases, ratings and grind settings on top of
a shared catalog, so we need real accounts and an admin role. We use Better Auth
with its Drizzle adapter, so users and sessions live in our own Neon database at
no cost, and its passkey and admin plugins cover sign-in and roles without
writing that ourselves. People sign in with Google or a passkey: neither needs
an email-sending service or stored passwords, and Sign in with Apple was skipped
because it needs a paid Apple developer account. Sign-up is invite-only for now
to stay comfortably inside the free tiers.

## Considered Options

- **nuxt-auth-utils**: lighter and Nuxt-native, but user tables, roles and
  invites would all be ours to build and test.
- **Neon Auth (managed Better Auth)**: free and in the same database, but its
  plugin set is fixed (no custom plugins; passkeys and sign-up controls are not
  listed as supported) and Nuxt is not a supported framework. Running Better
  Auth inside our own Nuxt server keeps passkeys, invites and roles in reach,
  and lets the auth flows run in our PGlite integration tests.
- **Supabase Auth / Clerk**: hosted, but adds a second vendor and either couples
  us to Supabase or hits paid tiers as users grow.

## Pausing people and changing roles

Admins see everyone who joined on `/admin/users`, where they can make someone an
admin or a user again, and pause or unpause them. Pausing sets the admin
plugin's `banned` flag, so its session hook refuses to sign them in, and deletes
their sessions. We write the columns ourselves (`server/utils/users.ts`) rather
than calling the plugin's `banUser` and `setRole`, so the rules stay in one
place that the PGlite tests cover: an admin cannot change their own account, and
pausing leaves their coffee, shelves and invites as they are. A paused user's
open app keeps working until its session cookie cache runs out, up to an hour
(ADR 0009); a paused or demoted admin loses admin routes on the next request.

Email and password sign-in was added later, once the app needed to send email
for shelves; see ADR 0004.

## Trusted hosts

Better Auth only redirects to, and accepts requests from, hosts we trust, and a
password reset sends its token to the redirect it was given. So each environment
trusts only its own hosts (`authHostsFor` in `server/utils/auth.ts`): production
trusts `www.coffeee.app` and `coffeee.app`, a preview also trusts its own
deployment through Vercel's `VERCEL_URL` and `VERCEL_BRANCH_URL`, and anything
else trusts only localhost. We used to trust `coffeee-*.vercel.app`, but anyone
can create a Vercel project with that name, so a reset link could have sent
someone's token to a stranger's site. Don't bring the wildcard back.
