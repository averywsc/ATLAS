import { address, findInstance } from './instance.mjs'
import { chromium } from '@playwright/test'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.log('ERROR', e.message))
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 450))
})
page.on('response', (r) => {
  if (r.url().includes('/api/')) console.log(r.url(), r.status())
})
await page.goto(process.env.ATLAS_URL || address((await findInstance()).port))
await page.waitForTimeout(9000)
await page.screenshot({ path: '.cache/globe.png' })
console.log((await page.locator('body').innerText()).slice(0, 420))
await page.setViewportSize({ width: 390, height: 844 })
await page.waitForTimeout(600)
await page.screenshot({ path: '.cache/phone.png' })
await browser.close()
