import { readFileSync } from 'node:fs'
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
export const address = (port) => 'http://127.0.0.1:' + port
async function probe(port) {
  const get = (path, timeout = 1200) =>
    fetch(address(port) + '/api/' + path, {
      signal: AbortSignal.timeout(timeout),
      redirect: 'error',
    })
  try {
    const r = await get('status')
    if (!r.ok) return 'occupied'
    const info = await r.json()
    if (typeof info.ai !== 'boolean') return 'occupied'
    if (info.atlasVersion) return info.atlasVersion === version ? 'current' : 'occupied'
    // Earlier builds identified the assistant only. The first 1.1 server also serves Kp.
    if (version === '1.1.0') {
      const kp = await get('kp', 3000)
      if (kp.ok && Array.isArray((await kp.json()).value)) return 'current'
    }
  } catch (e) {
    if (e.cause?.code === 'ECONNREFUSED') return 'free'
  }
  return 'occupied'
}
export async function findInstance() {
  const candidates = [4173, 4174, 4175]
  const results = await Promise.all(candidates.map(probe))
  const current = results.indexOf('current')
  if (current >= 0) return { port: candidates[current], running: true }
  const free = results.indexOf('free')
  if (free < 0) throw Error('ATLAS needs a free port between 4173 and 4175.')
  return { port: candidates[free], running: false }
}
