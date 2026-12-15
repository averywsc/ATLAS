import { address, findInstance } from './instance.mjs'
import { chromium, expect } from '@playwright/test'
const url = process.env.ATLAS_URL || address((await findInstance()).port)
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.text().includes('Shader Error')) errors.push(m.text())
  })
  const q = (s) => page.locator(s)
  const shot = (name) => page.screenshot({ path: '.cache/' + name + '.png' })
  await page.addInitScript(() => {
    localStorage.setItem('atlas.layers', JSON.stringify({ flights: false }))
    localStorage.setItem('atlas.motion', 'false')
  })
  await page.goto(url)
  await expect(q('#world svg')).toBeVisible()
  await expect(q('#bars')).toBeVisible({ timeout: 16000 })
  await page.waitForTimeout(1200)
  await shot('laptop')
  const world = await q('#world svg').boundingBox()
  await page.mouse.click(world.x + world.width * 0.75, world.y + world.height * 0.67)
  await expect(q('#coords')).toContainText('S')
  await expect(q('#coords')).toContainText(/(89|90|91)\.\d+°E/)
  await q('#home').click()
  await expect(q('#coords')).toContainText('20.00°E')
  await page.keyboard.press('m')
  await expect(q('#reading')).toContainText('starting')
  await page.mouse.click(570, 355)
  await page.mouse.click(710, 355)
  await expect(q('#reading')).toContainText(/3,6\d\d(\.\d)? km.*7\d° initial bearing/)
  await shot('ruler')
  await q('#clearRange').click()
  await expect(q('#reading')).toContainText('starting')
  await page.keyboard.press('Escape')
  await expect(q('#range')).toBeHidden()
  for (const [width, height] of [
    [1536, 864],
    [1366, 768],
    [1280, 720],
    [1024, 768],
    [820, 680],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(350)
    const info = await page.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect()
      const over = (s) =>
        document.querySelector(s).scrollHeight - document.querySelector(s).clientHeight
      return {
        leftOverflow: over('#left'),
        rightOverflow: over('#right'),
        search: rect('#search').width,
        gap: rect('#tools').left - rect('#assistant').right,
      }
    })
    console.log(width, info)
    expect(info.search).toBeGreaterThan(40)
    if (width >= 820) {
      expect(info.gap).toBeGreaterThan(0)
      expect(info.leftOverflow).toBeLessThanOrEqual(1)
      expect(info.rightOverflow).toBeLessThanOrEqual(1)
    }
    if (width === 820 || width === 320) await shot('small' + width)
  }
  await q('#mobileMap').click()
  await expect(q('#world')).toBeVisible()
  await q('#world').click()
  await expect(q('#coords')).toContainText(/0\.\d+°[NS]/)
  await q('#mobileMap').click()
  await q('#measure').click()
  await page.mouse.click(135, 325)
  await page.mouse.click(180, 325)
  await expect(q('#reading')).toContainText('km')
  await q('#closeRange').click()
  expect(errors).toEqual([])
  console.log('PASS: Navigator, ruler, mobile and desktop')
} finally {
  await browser.close()
}
