import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright-core'

const baseURL = 'http://localhost:5173'
const api = 'http://127.0.0.1:54321'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const errors = []

async function check(page, path) {
  await page.waitForURL(baseURL + path)
  await page.locator('h1').first().waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false,
    'Horizontal overflow on ' + path)
}

try {
  for (const role of ['owner', 'vendor']) {
    const context = await browser.newContext({ baseURL, viewport: { width: role === 'owner' ? 1280 : 360, height: 820 } })
    // Refuse to send any test data to a hosted API, even with a misconfigured dev server.
    await context.route('**/*', route => {
      const origin = new URL(route.request().url()).origin
      if ([baseURL, api].includes(origin)) return route.continue()
      errors.push('Unexpected origin: ' + origin)
      return route.abort()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.on('pageerror', error => errors.push(error.message))
    const email = 'qa-' + randomUUID() + '@example.com'
    const password = randomUUID() + 'a1A!'
    const button = name => page.getByRole('button', { name, exact: true })
    const field = name => page.locator('input[name="' + name + '"]')
    await page.goto('/')
    await check(page, '/')
    await page.goto(role === 'owner' ? '/owner/cart' : '/login')
    await check(page, '/login')
    await field('email').fill(email)
    await page.getByRole('link', { name: 'Create an account' }).click()
    await check(page, '/register')
    assert.equal(await field('email').inputValue(), email)
    if (role === 'vendor') await button('Vendor').click()
    await field('name').fill('Test ' + role)
    await field('password').fill(password)
    await button('Show password').click()
    assert.equal(await field('password').getAttribute('type'), 'text')
    await button('Hide password').click()
    await button('Create account').click()
    await check(page, role === 'owner' ? '/owner/cart' : '/vendor/profile')
    if (role === 'owner') {
      await page.goto('/owner/pets')
      await button('+ Add Pet').first().click()
      await page.getByPlaceholder('Bruno').fill('Maple')
      await page.getByLabel('Age (years)').fill('3')
      await page.getByLabel('Weight (kg)').fill('12')
      await button('Add Pet').click()
      await page.getByText('Maple', { exact: true }).first().waitFor()
    } else {
      await page.getByLabel('Business name').fill('Test shop')
      await page.getByLabel('Business description').fill('Food for cats and dogs')
      await page.getByLabel('Contact information').fill('Test city')
      await button('Create Vendor Profile').click()
      await button('Update Profile').waitFor()
      await button('Menu').click()
    }
    await button('Log out').click()
    await check(page, '/')
    await page.goto('/login')
    await field('email').fill(email)
    await field('password').fill(password)
    await page.locator('form button[type=submit]').click()
    await check(page, '/' + role)
    await page.reload()
    await check(page, '/' + role)
    if (role === 'owner') {
      await page.goto('/owner/pets')
      await page.getByText('Maple', { exact: true }).first().waitFor()
    }
    await page.goto('/marketplace')
    await page.getByRole('searchbox').fill(randomUUID())
    await button('Clear filters').click()
    assert.equal(await page.getByRole('searchbox').inputValue(), '')
    if (role === 'owner' && process.env.TEST_CATALOG === '1') {
      await button('Add to cart').first().click()
      await page.getByRole('link', {name: 'View cart'}).first().click()
      await check(page, '/owner/cart')
      await page.getByLabel('Delivery address').fill('Local test address')
      await button('Place COD Order').click()
      await check(page, '/owner/orders')
      await page.getByText('Demo order placed. No payment or delivery required.').waitFor()
      await page.getByText('Local test address', {exact: false}).first().waitFor()
      await page.goto('/owner/recommendations')
      await button('Generate Recommendations').click()
      const outcome = page.getByText(/saved to your history/i).or(page.getByRole('alert')).first()
      await outcome.waitFor({ timeout: 90000 })
      assert.match(await outcome.innerText(), /saved to your history/i)
      console.log('Local catalog checkout, order history and recommendations passed')
    }
    await context.close()
    console.log(role + ' signup, profile, logout, login, refresh and search passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
