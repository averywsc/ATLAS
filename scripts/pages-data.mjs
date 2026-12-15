import { provider } from '../src/providers.js'
import { writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'

// Only request public feeds here. Never package the desktop cache, user settings or model.
async function readFeed(key, url, ttl, adapt, save, text) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'ATLAS Earth Explorer (https://github.com/averywsc/ATLAS)' },
  })
  if (!response.ok) throw Error('HTTP ' + response.status)
  const value = adapt(text ? await response.text() : await response.json())
  return { at: Date.now(), value }
}
async function save(name, row) {
  await writeFile(
    new URL('../dist-pages/data/' + name + '.json', import.meta.url),
    JSON.stringify(row),
  )
  console.log(name, row.value.length)
}
async function marine() {
  try {
    await save('buoys', await provider('buoys', new URLSearchParams(), readFeed))
  } catch (e) {
    console.warn('Ocean snapshot unavailable:', e.message)
    await save('buoys', { value: [] })
  }
}
async function aircraft() {
  const byID = new Map()
  const at = Date.now()
  const regions = [
    [50, 2],
    [37, 20],
    [39, 31],
    [25, 55],
    [-37, 175],
    [-34, 151],
    [35, 140],
    [40, -74],
    [34, -118],
  ]
  for (const [lat, lon] of regions) {
    try {
      const r = await provider('flights', new URLSearchParams({ lat, lon }), readFeed)
      for (const f of r.value) if (Number.isFinite(f.time)) byID.set(f.id, f)
    } catch (e) {
      console.warn('Flight snapshot incomplete:', e.message)
      if (e.message === 'HTTP 429' || e.name === 'TimeoutError') break
    }
    await wait(1250)
  }
  await save('flights', { at, value: [...byID.values()] })
}
await Promise.all([marine(), aircraft()])
