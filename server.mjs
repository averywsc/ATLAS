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
const minutes = 60000
async function api(req, name, q) {
  const lat = Number(q.get('lat')),
    lon = Number(q.get('lon'))
  if (!Number.isFinite(lat + lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    throw Error('Invalid coordinates')
  const point = lat.toFixed(2) + '-' + lon.toFixed(2)
  switch (name) {
    case 'status':
      return { ai: available, atlasVersion }
    case 'ask':
      if (req.method === 'POST' && req.headers['content-type'] === 'application/json')
        return answer(req)
      break
    case 'places': {
      const term = (q.get('q') || '').slice(0, 80)
      return cached(
        'places-' + term,
        'https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&name=' +
          encodeURIComponent(term),
        360 * minutes,
        (x) =>
          (x.results || []).map((p) => ({
            id: 'p' + p.id,
            name: p.name,
            region: p.admin1,
            country: p.country,
            code: p.country_code,
            lat: p.latitude,
            lon: p.longitude,
            population: p.population,
            zone: p.timezone,
          })),
      )
    }
    case 'kp':
      return cached(
        'kp',
        'https://services.swpc.noaa.gov/json/planetary_k_index_1m.json',
        3 * minutes,
        (x) => {
          const rows = x
            .filter((p) => Number.isFinite(p.estimated_kp))
            .map((p) => [Date.parse(p.time_tag.replace(/Z?$/, 'Z')), p.estimated_kp])
            .filter((p) => isFinite(p[0]))
            .sort((a, b) => a[0] - b[0])
          if (!rows.length) throw Error('Empty index')
          return rows.slice(-360)
        },
        true,
      )
    case 'aurora':
      return cached(
        'aurora',
        'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',
        6 * minutes,
        (x) => {
          const time = Date.parse(x['Forecast Time'])
          if (!time || x.coordinates.length < 60000) throw Error('Incomplete forecast')
          const grid = new Uint8Array(360 * 181)
          for (let [lon, lat, v] of x.coordinates)
            grid[360 * (lat + 90) + ((lon + 180) % 360)] = Math.min(100, Math.max(0, v))
          return { time, grid: Buffer.from(grid).toString('base64') }
        },
        true,
      )
    case 'buoys':
      return cached(
        'buoys',
        'https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt',
        12 * minutes,
        (x) => {
          const num = (s) => (Number.isFinite(Number(s)) ? Number(s) : null)
          const stations = x
            .trim()
            .split(/\r?\n/)
            .slice(2)
            .map((line) => {
              const r = line.trim().split(/\s+/)
              return {
                id: 'buoy-' + r[0],
                name: 'Station ' + r[0],
                code: r[0],
                lat: +r[1],
                lon: +r[2],
                time: Date.UTC(+r[3], +r[4] - 1, +r[5], +r[6], +r[7]),
                wind: num(r[9]),
                waves: num(r[11]),
                water: num(r[18]),
                pressure: num(r[15]),
              }
            })
            .filter(
              (p) =>
                /^[0-9A-Z]+$/.test(p.code) &&
                Math.abs(p.lat) <= 90 &&
                Math.abs(p.lon) <= 180 &&
                p.time &&
                [p.water, p.waves].some(Number.isFinite),
            )
          if (!stations.length) throw Error('No ocean observations')
          return stations
        },
        true,
        true,
      )
    case 'air': {
      const pairs = (q.get('points') || '').split(';').map((item) => item.split(',').map(Number))
      if (
        !pairs.length ||
        pairs.length > 16 ||
        pairs.some(([x, y]) => !Number.isFinite(x + y) || Math.abs(x) > 90 || Math.abs(y) > 180)
      )
        throw Error('Invalid air request')
      const coords = [0, 1].map((i) => pairs.map((p) => p[i].toFixed(2)).join(','))
      return cached(
        'air-' + coords.join('_'),
        'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' +
          coords[0] +
          '&longitude=' +
          coords[1] +
          '&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&timezone=GMT',
        30 * minutes,
        (x) => {
          const records = (Array.isArray(x) ? x : [x]).map((p) => ({
            ...p.current,
            time: Date.parse(p.current.time + 'Z'),
          }))
          if (records.length !== pairs.length) throw Error('Partial AQI response')
          return records
        },
      )
    }
    case 'weather':
      return cached(
        'weather-' + point,
        'https://api.open-meteo.com/v1/forecast?latitude=' +
          lat +
          '&longitude=' +
          lon +
          '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day,precipitation&timezone=auto',
        15 * minutes,
        (x) => ({ ...x.current, zone: x.timezone }),
      )
    case 'quakes':
      return cached(
        'quakes',
        'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
        2 * minutes,
        (x) =>
          x.features.map(({ id, geometry: g, properties: p }) => ({
            id,
            lat: g.coordinates[1],
            lon: g.coordinates[0],
            depth: g.coordinates[2],
            mag: p.mag,
            time: p.time,
            name: p.place,
            url: p.url,
          })),
        true,
      )
    case 'events':
      return cached(
        'events',
        'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=100',
        30 * minutes,
        (x) =>
          x.events.flatMap((e) => {
            const g = e.geometry.filter((g) => g.type === 'Point').at(-1)
            return g
              ? [
                  {
                    id: e.id,
                    name: e.title,
                    kind: e.categories[0].title,
                    lat: g.coordinates[1],
                    lon: g.coordinates[0],
                    time: Date.parse(g.date),
                    url: e.link,
                  },
                ]
              : []
          }),
        true,
      )
    case 'flights':
      return cached(
        'flights-' + point,
        'https://api.adsb.lol/v2/point/' + lat + '/' + lon + '/250',
        75 * 1000,
        (x) =>
          x.ac
            .filter(
              (a) =>
                a.flight?.trim() &&
                a.lat != null &&
                a.lon != null &&
                a.alt_baro > 1500 &&
                a.track != null &&
                a.gs > 50 &&
                a.seen_pos < 40 &&
                !(a.dbFlags & 1) &&
                /^([A-Z]{3})\d/.test(a.flight.trim()),
            )
            .map((a) => ({
              id: a.hex,
              name: a.flight.trim(),
              lat: a.lat,
              lon: a.lon,
              alt: a.alt_baro,
              heading: a.track,
              speed: a.gs,
              aircraft: a.t,
              time: x.now - a.seen_pos * 1000,
            })),
      )
    case 'satellites': {
      const groups = await Promise.allSettled(
        ['stations', 'weather', 'science'].map((group) =>
          cached(
            group,
            'https://celestrak.org/NORAD/elements/gp.php?GROUP=' + group + '&FORMAT=json',
            125 * minutes,
            (rows) =>
              rows.filter(
                (r) =>
                  r.MEAN_MOTION > 10 &&
                  /^(ISS \(ZARYA\)|CSS \(TIANHE\)|HST|NOAA |AQUA|TERRA|METOP|SUOMI|SENTINEL|CRYOSAT|SWAS|TIMED|FENGYUN|FGRST|NUSTAR|BRITE|HINODE|SCISAT|METEOR|NEOSSAT|IRIS)/.test(
                    r.OBJECT_NAME,
                  ),
              ),
            true,
          ),
        ),
      )
      const good = groups.filter((r) => r.status === 'fulfilled').map((r) => r.value)
      if (!good.length) throw Error('No orbital elements')
      return {
        at: Math.min(...good.map((r) => r.at)),
        stale: good.some((r) => r.stale),
        partial: good.length < 3,
        value: good.flatMap((r) => r.value),
      }
    }
  }
  throw Error('Unknown request')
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
