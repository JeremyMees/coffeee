import { describe, expect, it } from 'vitest'
import {
  appShellEdgeRoute,
  appShellFallbackDenylist,
  appShellPath,
} from '#shared/utils/app-shell'

function servesShell(path: string) {
  return new RegExp(appShellEdgeRoute().src).test(path)
}

function fallsBackToShell(pathAndSearch: string) {
  return !appShellFallbackDenylist.some(denied => denied.test(pathAndSearch))
}

describe('appShellEdgeRoute', () => {
  it.each([
    '/',
    '/notifications',
    '/shelves/home-ab12',
    '/shelves/home-ab12/library',
    '/coffees/ayele-fulasa-cd34',
    '/invite/a-token',
    '/a-path-the-app-does-not-have',
  ])('serves the static shell for %s', path => {
    expect(servesShell(path)).toBe(true)
  })

  it.each([
    '/welcome',
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password',
    '/api/me',
    '/_nuxt/entry.js',
    '/_vercel/insights/script.js',
    '/200.html',
    '/sw.js',
    '/robots.txt',
  ])('leaves %s to its own file or function', path => {
    expect(servesShell(path)).toBe(false)
  })

  it('rewrites to the shell with the headers it is given', () => {
    const headers = { 'content-security-policy': "script-src 'self'" }

    expect(appShellEdgeRoute(headers)).toMatchObject({
      dest: appShellPath,
      headers,
    })
  })
})

describe('appShellFallbackDenylist', () => {
  it.each([
    '/',
    '/notifications',
    '/shelves/home-ab12/library?roaster=square-mile',
    '/share?url=https://roaster.example/ayele.html',
    '/?add=coffee',
    '/invite/a-token',
  ])('lets the service worker open %s from the shell', path => {
    expect(fallsBackToShell(path)).toBe(true)
  })

  it.each([
    '/welcome',
    '/sign-in',
    '/sign-in?redirect=/notifications',
    '/sign-up',
    '/forgot-password',
    '/reset-password?token=t',
    '/api/me',
    '/_nuxt/entry.js',
    '/og-image.png',
    '/robots.txt?x=1',
  ])('leaves %s to the network', path => {
    expect(fallsBackToShell(path)).toBe(false)
  })
})
