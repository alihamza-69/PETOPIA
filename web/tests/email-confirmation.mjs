import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = process.env.TEST_SITE ? null : await preview({ preview: { host: '127.0.0.1' } })
const site = process.env.TEST_SITE || server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  for (const role of ['owner', 'vendor']) {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    page.setDefaultTimeout(7000)
    let signup
    await page.route('**/*', route => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.pathname === '/auth/v1/signup') {
        signup = { url, body: request.postDataJSON() }
        return route.fulfill({ json: { id: 'test', email: signup.body.email } })
      }
      return url.origin === new URL(site).origin && request.method() === 'GET'
        ? route.continue() : route.abort()
    })
    await page.goto(new URL('/register', site).href)
    if (role === 'vendor') await page.getByRole('button', { name: 'Vendor' }).click()
    await page.fill('[name=name]', 'Test User')
    await page.fill('[name=email]', 'test@example.com')
    await page.fill('[name=password]', 'Test-only-123!')
    await page.getByRole('button', { name: 'Create account' }).click()
    await page.getByRole('heading', { name: 'Check your email' }).waitFor()
    assert.equal(signup.body.data.role, role)
    assert.equal(signup.url.searchParams.get('redirect_to'), new URL('/login', site).href)
    await page.getByText('Log in after confirmation').click()
    assert.equal(await page.inputValue('[name=email]'), 'test@example.com')
    assert.equal(await page.inputValue('[name=password]'), '')
    console.log(role, 'confirmation flow passed with mocked signup')
    await page.close()
  }
} finally {
  await browser?.close()
  await server?.close()
}
