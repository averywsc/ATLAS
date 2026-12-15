import { provider } from './src/providers.js'
import http from 'node:http'
import { setDefaultResultOrder } from 'node:dns'
setDefaultResultOrder('ipv4first')
import { fileURLToPath } from 'node:url'
import {
  createReadStream,
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  statSync,
} from 'node:fs'
import { resolve, join, extname, sep } from 'node:path'
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
const root = fileURLToPath(new URL('.', import.meta.url)),
  dist = join(root, 'dist')
const dev = process.argv.includes('--dev')
  ? await (await import('vite')).createServer({ server: { middlewareMode: true }, appType: 'spa' })
  : null
const { version: atlasVersion } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const dataDir = join(root, '.cache')
try {
  mkdirSync(dataDir, { recursive: true })
} catch {
  console.warn('Using memory cache')
}
const cache = new Map(),
  pending = new Map()
let flightCooldown = 0
async function cached(key, url, ttl, adapt = (x) => x, save = false, text = false) {
  if (pending.has(key)) return pending.get(key)
  const file = join(dataDir, key + '.json')
  if (save && !cache.has(key) && existsSync(file))
    try {
      cache.set(key, JSON.parse(readFileSync(file, 'utf8')))
    } catch {}
  const prev = cache.get(key)
  if (prev && Date.now() - prev.at < ttl) return prev
  const task = Promise.resolve().then(async () => {
    try {
      if (key.startsWith('flights-') && Date.now() < flightCooldown)
        throw Error('Flight feed paused')
      const r = await fetch(url, {
        signal: AbortSignal.timeout(key.startsWith('flights-') ? 6500 : 14000),
        headers: { 'User-Agent': 'AtlasGlobe/1.0 (personal globe viewer)' },
      })
      if (r.status === 429 && key.startsWith('flights-'))
        flightCooldown =
          Date.now() + Math.max(60, Number(r.headers.get('Retry-After')) || 3600) * 1000
      if (!r.ok) throw Error('upstream ' + r.status)
      const value = adapt(text ? await r.text() : await r.json())
      const row = { value, at: Date.now() }
      if (cache.size > 500) cache.delete([...cache.keys()].find((k) => k.includes('-')))
      cache.set(key, row)
      if (save) {
        try {
          writeFileSync(file, JSON.stringify(row))
        } catch {
          console.warn('Disk cache unavailable')
        }
      }
      return row
    } catch (e) {
      console.warn(key.split('-')[0], e.cause?.code || e.message)
      if (prev) return { ...prev, stale: true }
      throw e
    } finally {
      pending.delete(key)
    }
  })
  pending.set(key, task)
  return task
}
const magi = join(process.env.LOCALAPPDATA || homedir(), 'MAGI Control Centre', 'Rei-v1')
const model = process.env.ATLAS_MODEL || join(magi, 'qwen.gguf')
const python = process.env.ATLAS_PYTHON || join(magi, 'venv', 'Scripts', 'python.exe')
const available = existsSync(model) && existsSync(python)
let busy = false
async function answer(req) {
  if (!available || busy) throw Error('AI unavailable')
  let input = ''
  for await (const chunk of req) {
    input += chunk
    if (input.length > 6400) throw Error('Request too long')
  }
  const { question, context } = JSON.parse(input)
  if (!question || typeof question !== 'string' || typeof context !== 'string')
    throw Error('Bad request')
  busy = true
  try {
    return await new Promise((ok, fail) => {
      const p = spawn(
        python,
        ['-I', '-B', '-X', 'utf8', join(root, 'scripts', 'guide.py'), model],
        { windowsHide: true, timeout: 48000 },
      )
      let result = ''
      p.stdout.setEncoding('utf8')
      p.stdout.on('data', (b) => (result += b))
      p.stderr.resume()
      p.on('error', fail)
      p.stdin.on('error', fail)
      p.on('close', (code) =>
        code === 0 && result.trim()
          ? ok({ answer: result.trim() })
          : fail(Error('No model response')),
      )
      p.stdin.end(
        JSON.stringify({ question: question.slice(0, 360), context: context.slice(0, 3000) }),
      )
    })
  } finally {
    busy = false
  }
}
async function api(req, name, q) {
  switch (name) {
    case 'status':
      return { ai: available, atlasVersion }
    case 'ask':
      if (req.method === 'POST' && req.headers['content-type'] === 'application/json')
        return answer(req)
      break
    default:
      return provider(name, q, cached)
  }
  throw Error('Invalid request')
}
const types = {
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
const port = Number(process.env.PORT || 4173)
http
  .createServer(async (req, res) => {
    try {
      if (!['localhost', '127.0.0.1'].includes(req.headers.host?.split(':')[0])) {
        res.writeHead(403).end()
        return
      }
      const u = new URL(req.url, 'http://localhost')
      if (u.pathname.startsWith('/api/')) {
        if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) {
          res.writeHead(403).end()
          return
        }
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify(await api(req, u.pathname.slice(5), u.searchParams)))
        return
      }
      if (dev) {
        dev.middlewares(req, res)
        return
      }
      const file = resolve(
        dist,
        '.' + (u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname)),
      )
      if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
        res.writeHead(404).end()
        return
      }
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
      if (/\.(jpg|png|woff2)$/.test(file)) res.setHeader('Cache-Control', 'max-age=86400')
      createReadStream(file).pipe(res)
    } catch {
      res.writeHead(503).end('{"error":"Source unavailable"}')
    }
  })
  .listen(port, '127.0.0.1', () => console.log('ATLAS running at http://127.0.0.1:' + port))
