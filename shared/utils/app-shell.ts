import { staticPublicPaths } from './sign-in.ts'

export const appShellPath = '/200.html'

const servedElsewhere = [
  'api/',
  '_',
  ...staticPublicPaths.map(path => path.slice(1)),
]

export function appShellEdgeRoute(headers: Record<string, string> = {}) {
  return {
    src: `^/((?!${servedElsewhere.join('|')})[^.]*)$`,
    dest: appShellPath,
    headers,
  }
}

export const appShellFallbackDenylist = [
  /^\/(?:api\/|_)/,
  /^[^?]*\.[^/?]*(?:\?|$)/,
  ...staticPublicPaths.map(path => new RegExp(`^${path}(?:[/?#]|$)`)),
]
