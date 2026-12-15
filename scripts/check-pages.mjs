import { chromium, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { once } from 'node:events'

const root = new URL('../dist-pages/', import.meta.url)
const types = {
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
}
const failures = []
const prefix = '/ATLAS/'
// No SPA rewrite or API routes. Every same-origin request must resolve inside the Pages folder.
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname
    if (!pathname.startsWith(prefix)) throw Error('Wrong base')
    const file = new URL(pathname.slice(prefix.length) || 'index.html', root)
    if (!file.href.startsWith(root.href) || /%|[\\:]/.test(pathname)) throw Error('Bad path')
    const body = await readFile(file)
    res
      .writeHead(200, {
        'content-type': types[extname(file.pathname)] || 'application/octet-stream',
      })
      .end(body)
  } catch {
    failures.push(req.url)
    res.writeHead(404).end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  const url = 'http://127.0.0.1:' + server.address().port + prefix
  browser = await chromium.launch({
    channel: process.env.CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('requestfailed', (r) =>
    console.log('Unavailable', new URL(r.url()).hostname, r.failure().errorText),
  )
  await page.goto(url)
  await expect(page).toHaveTitle('ATLAS | Earth Explorer')
  for (const href of await page
    .locator('link[rel=icon]')
    .evaluateAll((links) => links.map((a) => a.href))) {
    expect(href.startsWith(url)).toBe(true)
    const response = await fetch(href)
    expect(response.headers.get('content-type')).toMatch(/^image\//)
  }
  const q = (s) => page.locator(s)
  const toggle = (k) => q('[data-layer=' + k + ']').click()
  await expect(q('#brand img')).toHaveJSProperty('complete', true)
  await toggle('airports')
  await expect(q('#count-airports')).toHaveText('1,148')
  await toggle('plates')
  await expect(q('#count-plates')).toHaveText('241')
  await expect(q('#count-flights')).toHaveText(/[1-9]/)
  await expect(q('#legend')).toContainText('Snapshot')
  await q('#airTraffic').click()
  await expect(q('#boardDate')).toContainText('Snapshot')
  await q('#trafficList .item').first().click()
  await expect(q('.detail')).toContainText('Snapshot')
  await expect(q('#followFlight')).toBeHidden()
  await q('#home').click()
  await toggle('buoys')
  await expect(q('#count-buoys')).toHaveText(/[1-9]/)
  await expect(q('#bars')).toBeVisible({ timeout: 18000 })
  for (const k of ['events', 'quakes', 'satellites'])
    await expect(q('#count-' + k)).toHaveText(/[0-9]/, { timeout: 18000 })
  await q('#search').fill('Auckland')
  await q('#suggestions .item').first().click()
  await expect(q('.conditions')).toBeVisible({ timeout: 16000 })
  await q('#ask').fill('Where is the ISS?')
  await q('#ask').press('Enter')
  await expect(q('.reply').last()).toContainText('CelesTrak')
  expect(failures).toEqual([])
  console.log(
    'PASS: static /ATLAS/ paths, favicon, recorded layers, live feeds, place details and guide',
  )
} finally {
  await browser?.close()
  server.close()
}
