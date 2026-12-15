import { provider } from './providers.js'

// GitHub Pages has no application server. Keep requests and cached data scoped to this tab.
const cache = new Map(),
  pending = new Map()
async function cached(key, url, ttl, adapt = (x) => x) {
  const prior = cache.get(key)
  if (prior && Date.now() - prior.at < ttl) return prior
  if (pending.has(key)) return pending.get(key)
  const load = async () => {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(14000),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      })
      if (!response.ok) throw Error('Feed unavailable')
      const row = { at: Date.now(), value: adapt(await response.json()) }
      if (cache.size >= 180) cache.delete(cache.keys().next().value)
      cache.set(key, row)
      return row
    } catch (e) {
      if (prior) return { ...prior, stale: true }
      throw e
    } finally {
      pending.delete(key)
    }
  }
  pending.set(key, load())
  return pending.get(key)
}

export async function request(path, options) {
  const [name, query] = path.split('?')
  if (name === 'status') return { ai: false }
  if (name === 'flights' || name === 'buoys') {
    const res = await fetch(import.meta.env.BASE_URL + 'data/' + name + '.json', {
      cache: 'no-cache',
    })
    if (!res.ok) throw Error('Snapshot unavailable')
    const row = await res.json()
    if (!row.value?.length || !row.at) throw Error('No observations')
    return { ...row, snapshot: true }
  }
  const result = await provider(name, new URLSearchParams(query), cached)
  options?.signal?.throwIfAborted()
  return result
}
