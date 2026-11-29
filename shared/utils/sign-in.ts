export const staticPublicPaths = [
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password',
]

const publicPaths = [...staticPublicPaths, '/invite/']

export function isPublicPath(path: string) {
  return publicPaths.some(publicPath => path.startsWith(publicPath))
}

export function leavesWhenSignedIn(path: string) {
  return staticPublicPaths.includes(path.split(/[?#]/)[0] ?? '')
}

export function safeRedirect(redirect: unknown) {
  return typeof redirect === 'string' && /^\/(?![/\\])/.test(redirect)
    ? redirect
    : '/'
}

export function signInFor(fullPath: string): {
  path: string
  query: Record<string, string>
} {
  return {
    path: '/sign-in',
    query: fullPath === '/' ? {} : { redirect: fullPath },
  }
}

export const sessionCookie = '__Secure-better-auth.session_token'

const signedOut = [{ type: 'cookie', key: sessionCookie }]

const skippedOnTheEdge = [
  'api/',
  '_',
  ...publicPaths.map(path => path.slice(1)),
]

export function signedOutEdgeRoutes() {
  return [
    {
      src: '^/$',
      missing: signedOut,
      status: 302,
      headers: { Location: '/sign-in' },
    },
    {
      src: `^/((?!${skippedOnTheEdge.join('|')})[^.]+)$`,
      missing: signedOut,
      status: 302,
      headers: { Location: '/sign-in?redirect=/$1' },
    },
  ]
}

export function signedOutUserEdgeRoute() {
  return {
    src: '^/api/me$',
    missing: signedOut,
    dest: '/signed-out.json',
    status: 401,
  }
}
