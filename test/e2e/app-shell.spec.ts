import type { Page } from '@playwright/test'
import { expect, test } from './support/fixtures'

async function watchViolations(page: Page) {
  const violations: string[] = []

  page.on('console', message => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text())
    }
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => {
      console.error(
        `Content Security Policy: ${event.violatedDirective} ${event.blockedURI}`,
      )
    })
  })

  return violations
}

async function installed(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
}

test('builds the app shell as a static page with hashes instead of a nonce', async ({
  request,
}) => {
  const response = await request.get('/200.html')
  const html = await response.text()

  expect(response.status()).toBe(200)
  expect(response.headers()['content-security-policy']).toMatch(
    /script-src 'self' 'sha256-[^;]+;/,
  )
  expect(html).not.toContain('nonce=')
  expect(html).toContain('<div id="__nuxt"></div>')
})

test('opens a signed-in page from the service worker copy of the shell', async ({
  page,
}) => {
  const violations = await watchViolations(page)
  await page.goto('/notifications')
  await installed(page)

  const response = await page.goto('/notifications')

  expect(response!.fromServiceWorker()).toBe(true)
  expect(response!.headers()['content-security-policy']).toContain("'sha256-")
  await expect(page.getByTestId('notifications-empty')).toBeVisible()
  expect(violations).toEqual([])
})

test('opens the shelf with saved data while offline', async ({
  page,
  context,
  member,
}) => {
  await page.goto('/')
  await expect(page.getByTestId('stock-empty')).toBeVisible()
  await installed(page)
  await expect(page.getByTestId('stock-empty')).toBeVisible()
  await page.waitForTimeout(1500)

  await context.setOffline(true)
  await page.goto('/')

  await expect(page).toHaveURL(
    new RegExp(`/shelves/[a-z0-9-]*${member.shelfId}$`),
  )
  await expect(page.getByTestId('stock-empty')).toBeVisible()
  await context.setOffline(false)
})

test('shows the app 404 page for a path it does not have', async ({ page }) => {
  await page.goto('/a-page-that-does-not-exist')

  await expect(page.getByTestId('error-title')).toHaveText('Not found')
})
