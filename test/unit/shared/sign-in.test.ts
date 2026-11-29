import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  isPublicPath,
  leavesWhenSignedIn,
  safeRedirect,
  sessionCookie,
  signedOutEdgeRoutes,
  signedOutUserEdgeRoute,
  signInFor,
  staticPublicPaths,
} from '#shared/utils/sign-in'

describe('isPublicPath', () => {
  it.each(['/sign-in', '/sign-up', '/forgot-password', '/invite/token'])(
    'lets %s through without signing in',
    path => expect(isPublicPath(path)).toBe(true),
  )

  it.each(['/', '/notifications', '/invite'])('asks to sign in for %s', path =>
    expect(isPublicPath(path)).toBe(false),
  )
})

describe('signInFor', () => {
  it('brings people back to the page they asked for', () => {
    expect(signInFor('/notifications?x=1')).toEqual({
      path: '/sign-in',
      query: { redirect: '/notifications?x=1' },
    })
  })

  it('leaves out the redirect for the home page', () => {
    expect(signInFor('/')).toEqual({ path: '/sign-in', query: {} })
  })
})

function edgeRedirectFor(path: string) {
  const route = signedOutEdgeRoutes().find(({ src }) =>
    new RegExp(src).test(path),
  )

  if (!route) return null

  return route.headers.Location.replace(
    '$1',
    new RegExp(route.src).exec(path)?.[1] ?? '',
  )
}

describe('signedOutEdgeRoutes', () => {
  it.each([
    ['/', '/sign-in'],
    ['/notifications', '/sign-in?redirect=/notifications'],
    [
      '/shelves/home-ab12/library',
      '/sign-in?redirect=/shelves/home-ab12/library',
    ],
  ])('sends signed-out visitors from %s to %s', (path, location) => {
    expect(edgeRedirectFor(path)).toBe(location)
  })

  it.each([
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password',
    '/invite/a-token',
    '/api/me',
    '/_nuxt/entry.js',
    '/_vercel/insights/script.js',
    '/sw.js',
    '/robots.txt',
    '/manifest.webmanifest',
    '/favicon.ico',
  ])('lets %s through', path => {
    expect(edgeRedirectFor(path)).toBeNull()
  })

  it('only redirects visitors without the session cookie', () => {
    for (const route of signedOutEdgeRoutes()) {
      expect(route.missing).toEqual([{ type: 'cookie', key: sessionCookie }])
    }
  })
})

describe('staticPublicPaths', () => {
  it('are the public pages that need no data from the server', () => {
    expect(staticPublicPaths).toEqual([
      '/sign-in',
      '/sign-up',
      '/forgot-password',
      '/reset-password',
    ])
    expect(staticPublicPaths.every(isPublicPath)).toBe(true)
  })
})

describe('leavesWhenSignedIn', () => {
  it.each([
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password?token=t',
    '/sign-in?error=x',
  ])('sends signed-in visitors away from %s', path =>
    expect(leavesWhenSignedIn(path)).toBe(true),
  )

  it.each(['/invite/token', '/notifications'])(
    'keeps signed-in visitors on %s',
    path => expect(leavesWhenSignedIn(path)).toBe(false),
  )
})

describe('safeRedirect', () => {
  it('keeps a path on this site', () => {
    expect(safeRedirect('/notifications?x=1')).toBe('/notifications?x=1')
  })

  it.each([
    undefined,
    ['/a'],
    '//evil.example',
    '/\\evil.example',
    'https://evil.example',
  ])('falls back to the home page for %s', redirect =>
    expect(safeRedirect(redirect)).toBe('/'),
  )
})

describe('signedOutUserEdgeRoute', () => {
  it('answers /api/me with a 401 when there is no session cookie', () => {
    const route = signedOutUserEdgeRoute()

    expect(new RegExp(route.src).test('/api/me')).toBe(true)
    expect(new RegExp(route.src).test('/api/me/shelves')).toBe(false)
    expect(existsSync(`public${route.dest}`)).toBe(true)
    expect(route).toMatchObject({
      status: 401,
      missing: [{ type: 'cookie', key: sessionCookie }],
    })
  })
})
