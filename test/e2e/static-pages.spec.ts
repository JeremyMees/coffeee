import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { test as withPeople } from './support/fixtures'

const staticPages = [
  ['/welcome', 'welcome-title'],
  ['/sign-in', 'sign-in-title'],
  ['/sign-up', 'sign-up-title'],
  ['/forgot-password', 'forgot-title'],
  ['/reset-password?token=a-token', 'reset-title'],
] as const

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

async function hydrated(page: Page) {
  await page.waitForFunction(() =>
    Boolean(
      (document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)
        ?.__vue_app__,
    ),
  )
}

for (const [path, title] of staticPages) {
  test(`serves ${path} as a static page with hashes instead of a nonce`, async ({
    page,
  }) => {
    const violations = await watchViolations(page)

    const response = await page.goto(path)
    await hydrated(page)

    const policy = response!.headers()['content-security-policy']
    const html = await response!.text()

    expect(policy).toMatch(/script-src 'self' 'sha256-[^;]+;/)
    expect(policy).not.toContain('nonce-')
    expect(html).not.toContain('nonce=')
    expect(response!.headers()['x-frame-options']).toBe('SAMEORIGIN')
    expect(response!.headers()['cross-origin-opener-policy']).toBe(
      'same-origin',
    )
    await expect(page.getByTestId(title)).toBeVisible()
    expect(violations).toEqual([])
  })
}

test('loads the static pages again from the service worker cache', async ({
  page,
}) => {
  const violations = await watchViolations(page)

  await page.goto('/sign-in')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await hydrated(page)

  expect(
    await page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
  ).toBe(true)

  await page.getByTestId('sign-in-sign-up').click()

  await expect(page).toHaveURL(/\/sign-up$/)
  await expect(page.getByTestId('sign-up-title')).toBeVisible()
  expect(violations).toEqual([])
})

test('reads the query after loading a static page', async ({ page }) => {
  await page.goto('/sign-in?error=invite')
  await hydrated(page)

  await expect(page.getByTestId('sign-in-refused')).toBeVisible()

  await page.goto('/reset-password?token=a-token')
  await hydrated(page)

  await expect(page.getByTestId('reset-form')).toBeVisible()
  await expect(page.getByTestId('reset-expired')).toBeHidden()

  await page.goto('/reset-password')
  await hydrated(page)

  await expect(page.getByTestId('reset-expired')).toBeVisible()
})

test('lands a signed-out visitor sent to sign in on the static page', async ({
  page,
}) => {
  const response = await page.goto('/notifications')
  const url = new URL(page.url())

  expect(url.pathname).toBe('/sign-in')
  expect(url.searchParams.get('redirect')).toBe('/notifications')
  expect(response!.headers()['content-security-policy']).toContain("'sha256-")
})

withPeople(
  'sends a signed-in visitor from the welcome page into the app',
  async ({ page }) => {
    await page.goto('/welcome')

    await expect(page).toHaveURL(/\/shelves\//)
  },
)

withPeople(
  'sends a signed-in visitor from sign in into the app',
  async ({ page }) => {
    await page.goto('/sign-in')

    await expect(page).toHaveURL(/\/shelves\//)
  },
)

withPeople(
  'sends a signed-in visitor to the page sign in was asked to return to',
  async ({ page }) => {
    await page.goto('/sign-in?redirect=/notifications')

    await expect(page).toHaveURL(/\/notifications$/)
  },
)

withPeople(
  'sends a signed-in visitor from a password reset link into the app',
  async ({ page }) => {
    await page.goto('/reset-password?token=a-token')

    await expect(page).toHaveURL(/\/shelves\//)
  },
)
