import { preview } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const server = await preview({ preview: { host: '127.0.0.1' } })
const baseURL = server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ baseURL, viewport: { width, height: 840 } })
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    let role = 'owner'
    await page.route('https://*.supabase.co/**', (route) => {
      const url = new URL(route.request().url())
      const table = url.pathname.split('/').pop()
      const obj = { id: '1', full_name: 'Maya Smith', role, email: 'qa@example.com' }
      const food = {
        id: '2',
        name: 'Cat food',
        price: 1200,
        stock_quantity: 20,
        ingredients: 'Rice',
        species: 'Cat',
        vendor_id: 'v',
      }
      const data = {
        profiles: obj,
        pets: [{ name: 'Luna', id: 'p', species: 'Cat', age: 2, weight: 4, allergies: 'Fish' }],
        products: [food],
        user: obj,
        token: { access_token: 'qa', refresh_token: 'qa', expires_in: 3600, user: obj },
        vendor_profiles: { id: 'v', business_name: 'Shop' },
      }
      return route.fulfill({ json: data[table] || [] })
    })
    await page.goto('/')
    await page.getByRole('heading', { name: /Big love/ }).waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    await page.screenshot({ path: join(tmpdir(), 'petopia-' + width + '.jpg') })
    await page.goto('/login')
    await page.fill('[name=email]', 'qa@example.com')
    await page.fill('[name=password]', 'testing')
    await page.click('form button[type=submit]')
    await page.waitForURL(baseURL + 'owner')
    for (const path of [
      'research',
      'owner/care',
      'owner/scan',
      'owner/visits', 'owner/stays', 'vendor', 'vendor/stays', 'admin/applications','admin/stays',
      'owner/community',
      'marketplace',
      'vendor/insights',
      'admin/insights',
    ]) {
      role = path.startsWith('vendor') ? 'vendor' : path.startsWith('admin') ? 'admin' : 'owner'
      await page.goto('/' + path)
      await page.locator('h1').first().waitFor()
      await page.waitForTimeout(400)
      assert.equal(new URL(page.url()).pathname, '/' + path)
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        path,
      )
      if (path === 'owner/scan') {
        if (process.env.TEST_OCR === '1' && width === 1280) {
          const sample = await page.evaluate(() => {
            const canvas = document.createElement('canvas')
            canvas.width = 900
            canvas.height = 160
            const ctx = canvas.getContext('2d')
            ctx.fillStyle = 'white'
            ctx.fillRect(0, 0, 900, 160)
            ctx.fillStyle = 'black'
            ctx.font = '48px Arial'
            ctx.fillText('Ingredients: fish, rice, peas', 30, 90)
            return canvas.toDataURL().split(',')[1]
          })
          await page.setInputFiles('input[type=file]', {
            name: 'label.png',
            mimeType: 'image/png',
            buffer: Buffer.from(sample, 'base64'),
          })
          await page.waitForFunction(
            () => /fish/i.test(document.querySelector('textarea').value),
            null,
            { timeout: 45000 },
          )
          console.log('Real OCR passed on synthetic text')
        } else await page.fill('textarea', 'fish, rice')
        await page.getByText('Check listed allergies').click()
        await page.getByText('Possible conflicts · fish').waitFor()
      }
      if (path === 'marketplace') {
        await page.getByText('＋ Compare').click()
        await page.getByText('Compare · 1/3').waitFor()
      }
      console.log(width, path)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
