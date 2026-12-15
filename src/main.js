import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/space-grotesk/index.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import './console.css'
import '@fontsource-variable/ibm-plex-sans/index.css'
import './flight.css'
import { flightPosition } from './traffic.js'
import { attachNavigator, measureArc } from './navigator.js'
import { newSources, spacePanel, auroraGrid, strength, extraFacts } from './observations'
import {
  Plane,
  Satellite,
  TowerControl,
  Waves,
  Waypoints,
  Scan,
  CloudSunRain,
  RefreshCw,
  Focus,
  SunMedium,
  AudioLines,
  Activity,
  CloudSun,
  Flame,
  Layers,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Globe2,
  Clock3,
  Bookmark,
  Settings2,
  Search,
  Plus,
  Minus,
  Expand,
  Shrink,
  LocateFixed,
  RotateCw,
  ArrowUp,
  X,
  MapPin,
  CloudRain,
  Cloud,
  Sun,
  Moon,
  Wind,
  Droplets,
  Thermometer,
  Mountain,
  Radio,
  Orbit,
  Check,
  Info,
  ArrowLeft,
  Send,
  Map as MapIcon,
  ArrowRight,
  House,
  CloudLightning,
  CloudSnow,
  PanelLeft,
  Move,
  ChartNoAxesCombined,
  CalendarDays,
  CloudFog,
  Menu,
  Target,
  Ruler,
  TriangleAlert,
} from 'lucide'
import { createGlobe, makeSat, satPosition, cities } from './globe'
const $ = (id) => document.getElementById(id)
const all = (sel) => [...document.querySelectorAll(sel)]
const html = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icons = {
  Plane,
  Satellite,
  TowerControl,
  Waves,
  Waypoints,
  Scan,
  CloudSunRain,
  RefreshCw,
  Focus,
  SunMedium,
  AudioLines,
  Activity,
  CloudSun,
  Flame,
  Layers,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Globe2,
  Clock3,
  Bookmark,
  Settings2,
  Search,
  Plus,
  Minus,
  Expand,
  Shrink,
  LocateFixed,
  RotateCw,
  ArrowUp,
  X,
  MapPin,
  CloudRain,
  Cloud,
  Sun,
  Moon,
  Wind,
  Droplets,
  Thermometer,
  Mountain,
  Radio,
  Orbit,
  Check,
  Info,
  ArrowLeft,
  Send,
  MapIcon,
  ArrowRight,
  House,
  CloudLightning,
  CloudSnow,
  PanelLeft,
  Move,
  ChartNoAxesCombined,
  CalendarDays,
  CloudFog,
  Menu,
  Target,
  Ruler,
  TriangleAlert,
}
const ic = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[
    name
  ]
    .map(
      ([tag, a]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(a)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')}</svg>`
const btn = (id, icon, text, cls = '') =>
  `<button id="${id}" aria-label="${text}" title="${text}" class="icon ${cls}">${ic(icon, 19)}</button>`
const star = ic('AudioLines', 24)
const catalog = {
  flights: ['Flights', 'Plane', '#52deff'],
  satellites: ['Satellites', 'Satellite', '#eeeff2'],
  airports: ['Airports', 'TowerControl', '#a6defe'],
  quakes: ['Earthquakes', 'Activity', '#ff7848'],
  events: ['Natural events', 'Flame', '#ffbe76'],
  plates: ['Tectonic plates', 'Waypoints', '#ff9275'],
  weather: ['Weather', 'CloudSun', '#65afff'],
  air: ['Air quality', 'Wind', '#80efb1'],
  buoys: ['Ocean stations', 'Waves', '#48e3db'],
  aurora: ['Aurora', 'AudioLines', '#74ffca'],
}
const keys = Object.keys(catalog)
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('atlas.' + key)) ?? fallback
  } catch {
    return fallback
  }
}
const persist = (k, v) => {
  try {
    localStorage.setItem('atlas.' + k, JSON.stringify(v))
  } catch {}
}
const state = {
  mode: read('mode', 0),
  auto: false,
  compass: read('compass', true),
  grid: read('grid', true),
  borders: read('borders', true),
  labels: read('labels', true),
  motion: read('motion', !matchMedia('(prefers-reduced-motion:reduce)').matches),
  layers: {
    flights: true,
    satellites: true,
    quakes: true,
    events: true,
    airports: false,
    plates: false,
    air: false,
    buoys: false,
    aurora: false,
    weather: false,
    ...read('layers', {}),
  },
  data: Object.fromEntries(keys.map((k) => [k, []])),
  selected: null,
  unit: read('unit', 'C'),
  temp: (c) => Math.round(state.unit === 'C' ? c : 32 + c * 1.8) + '°' + state.unit,
}
let saved = read('saved', []),
  details = null,
  tab = 'all',
  results = [],
  currentView = 'home',
  askId = 0,
  searchId = 0,
  chat = [],
  ai = false
const status = {},
  weatherCache = new Map(),
  toggled = (key) => `<span class="switch" aria-hidden="true"></span>`
const gps = (o) =>
  [o.lat, o.lon]
    .map((v, i) => Math.abs(v).toFixed(2) + '°' + (i ? (v < 0 ? 'W' : 'E') : v < 0 ? 'S' : 'N'))
    .join('  ')
const link = (href, title) =>
  `<a target="_blank" rel="noopener noreferrer" href="${html(href)}">${html(title)} ${ic('ArrowUpRight', 13)}</a>`
const clock = (time, zone = 'UTC') =>
  new Date(time).toLocaleTimeString('en-GB', {
    timeZone: zone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  })
const age = (time) => {
  let m = Math.floor((Date.now() - time) / 60000)
  return m < 1
    ? 'Just now'
    : m < 60
      ? m + 'm ago'
      : m < 1440
        ? Math.floor(m / 60) + 'h ago'
        : Math.floor(m / 1440) + 'd ago'
}
const pages = import.meta.env.MODE === 'pages'
const snapshotDate = (time) => new Date(time).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
const api = async (path, opt) => {
  if (pages) return (await import('./pages.js')).request(path, opt)
  const r = await fetch('/api/' + path, opt)
  if (!r.ok) throw Error('Source unavailable')
  return r.json()
}
const point = (o) => 'lat=' + o.lat.toFixed(3) + '&lon=' + o.lon.toFixed(3)
const weatherIcon = (w) =>
  w.weather_code === 0
    ? w.is_day
      ? 'Sun'
      : 'Moon'
    : w.weather_code < 4
      ? 'Cloud'
      : w.weather_code < 50
        ? 'CloudFog'
        : w.weather_code >= 95
          ? 'CloudLightning'
          : w.weather_code >= 71 && w.weather_code <= 77
            ? 'CloudSnow'
            : 'CloudRain'
const conditions = (w) =>
  ({ 0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast' })[w.weather_code] ||
  {
    CloudFog: 'Fog',
    CloudRain: 'Rain or drizzle',
    CloudLightning: 'Thunderstorms',
    CloudSnow: 'Snow',
  }[weatherIcon(w)] ||
  'Cloudy'
const weather = async (o) => {
  const k = point(o)
  let r = weatherCache.get(k)
  if (!r || Date.now() - r.at > 900000) {
    r = await api('weather?' + k)
    weatherCache.set(k, r)
  }
  return { ...r.value, stale: r.stale }
}
const searchPlaces = async (q) => {
  const cleaned = q.toLowerCase().trim()
  const exact = cities.filter((c) => c.name.toLowerCase().startsWith(cleaned))
  const coords = cleaned.match(/^(-?\d+\.?\d*)[, ]+\s*(-?\d+\.?\d*)$/)
  if (coords && Math.abs(+coords[1]) <= 90 && Math.abs(+coords[2]) <= 180)
    return [{ name: 'Map point', id: q, lat: +coords[1], lon: +coords[2], type: 'place' }]
  const items = keys
    .filter((k) => !['weather', 'aurora', 'plates'].includes(k))
    .flatMap((k) => state.data[k])
    .filter((o) =>
      [o.code, o.ident, o.name, o.city].some((field) => field?.toLowerCase().includes(cleaned)),
    )
    .sort(
      (a, b) =>
        Number(b.code?.toLowerCase() === cleaned) - Number(a.code?.toLowerCase() === cleaned),
    )
    .slice(0, 6)
  if (items.some((o) => [o.code, o.ident, o.name].some((s) => s?.toLowerCase() === cleaned)))
    return items
  const more = await api('places?q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(4400) })
    .then((r) => r.value.map((p) => ({ ...p, type: 'place' })))
    .catch(() => [])
  return [...exact, ...items, ...more].filter(
    (p, i, a) =>
      i ===
      a.findIndex(
        (o) =>
          o.id === p.id ||
          (Math.abs(o.lat - p.lat) < 0.15 && Math.abs(o.lon - p.lon) < 0.15 && o.name === p.name),
      ),
  )
}
$('app').innerHTML = `
<header><button id="brand" aria-label="Atlas home"><img src="${import.meta.env.BASE_URL}atlas-blue.svg" alt=""><span>ATLAS</span></button>
<div class="searchBox">${ic('Search', 18)}<input id="search" aria-label="Search places, flights or satellites" autocomplete="off" placeholder="Search places, flights, satellites…"><kbd>/</kbd><button id="clearSearch" class="icon" hidden aria-label="Clear search">${ic('X', 16)}</button><section id="suggestions" class="glass pop" hidden></section></div>
<div id="top"><button class="signal" id="signal" title="Data sources"><svg viewBox="0 0 16 16" width="15" height="15" stroke="currentColor" stroke-width="2.5"><path d="M2 14v-3m4 3V8m4 6V5m4 9V2"/></svg><span id="connection">Connecting</span></button><span class="vline"></span><div id="utc"><b></b> UTC</div><span class="vline"></span>${btn('focus', 'Scan', 'Focus mode (F)')}${btn('saved', 'Bookmark', 'Saved places')}${btn('settings', 'Settings2', 'Settings')}</div></header>
<div id="mobileNav">${btn('mobileLayers', 'Layers', 'Map layers', 'glass')}${btn('mobileFeed', 'Activity', 'Activity', 'glass')}${btn('mobileSaved', 'Bookmark', 'Saved places', 'glass')}${btn('mobileMap', 'Globe2', 'World navigator', 'glass')}${btn('mobileSpace', 'Orbit', 'Space weather', 'glass')}</div>
<aside id="left">
<section class="glass layerPanel"><button class="panelTitle" id="toggleLayers" aria-expanded="true">${ic('Layers')}Map layers${ic('ChevronDown', 16)}</button>
<div id="layerList">${keys
  .map((k) => {
    const [name, icon, color] = catalog[k]
    return `<button data-layer="${k}" class="layer" role="switch" aria-checked="${state.layers[k]}" style="--color:${color}">${ic(icon, 19)}${name}<span class="count" id="count-${k}"></span>${toggled()}</button>`
  })
  .join(
    '',
  )}</div><button id="airTraffic">${ic('Plane', 16)}Flight board${ic('ArrowRight', 15)}</button></section>
<section class="glass styles"><button id="toggleStyles" class="panelTitle" aria-expanded="true">${ic('MapIcon')}Map style${ic('ChevronDown', 16)}</button>
<div id="modes">${['Natural', 'Night', 'Terrain'].map((s, i) => `<button class="mode" aria-pressed="${state.mode === i}" data-mode="${i}"><span>${ic('Check', 12)}</span>${s}</button>`).join('')}</div></section>
</aside>
<aside id="right"><section id="overview" class="glass">
<button class="panelTitle" id="toggleMap" aria-expanded="true">${ic('Globe2')}Navigator${ic('ChevronDown', 16)}</button>
<button id="world" aria-label="Click or drag to move the globe. Arrow keys move in ten degree steps. Enter centres on zero." title="Click or drag to move the globe"></button></section><section class="glass" id="side"></section><section class="glass" id="spacePanel"></section></aside>
<button id="exitTraffic" title="Restore other map layers">${ic('Plane', 15)}Flights only ${ic('X', 14)}</button>
<div id="legend" class="glass" hidden></div>
<section id="tools"><div class="toolgroup glass">${btn('home', 'LocateFixed', 'Reset globe')}${btn('measure', 'Ruler', 'Measure distance (M)')}${btn('rotate', 'RotateCw', 'Auto-rotate')}${btn('full', 'Expand', 'Fullscreen')}</div><div class="toolgroup glass">${btn('plus', 'Plus', 'Zoom in')}${btn('minus', 'Minus', 'Zoom out')}</div></section>
<div id="range" class="glass" hidden><output id="reading" aria-live="polite"></output>${btn('clearRange', 'RefreshCw', 'New measurement')}${btn('closeRange', 'X', 'Exit measurement')}</div>
<footer><span id="position">${ic('LocateFixed', 20)}<span id="coords"></span><i></i><span id="scale"></span></span>
<button id="sources" title="Data sources">${ic('Radio', 14)} Data sources</button></footer>
<div id="assistant"><section id="talk" class="glass pop" hidden></section>
<form id="question">${star}<input id="ask" placeholder="Ask ATLAS…" autocomplete="off" maxlength="350" aria-label="Ask Atlas"><button type="submit" aria-label="Send question">${ic('ArrowUp', 19)}</button></form></div>
<dialog id="modal" class="glass"><div id="dialogBody"></div></dialog>
<div id="toast" role="status" hidden></div>`
let toastTimer
function toast(s) {
  $('toast').textContent = s
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3200)
}
const globe = createGlobe(state, select, move)
state.stopFollowing = () => {
  state.following = false
  const button = $('followFlight')
  if (button) {
    button.textContent = 'Follow flight'
    button.setAttribute('aria-pressed', 'false')
  }
}
function openTraffic() {
  if (state.measure) measure(false)
  if (!state.layers.flights) toggleLayer('flights')
  state.selected = null
  state.stopFollowing()
  state.auto = false
  $('rotate').classList.remove('active')
  currentView = 'traffic'
  sidebar()
  if (innerWidth < 820) document.body.dataset.sheet = 'right'
}
$('airTraffic').onclick = openTraffic
$('exitTraffic').onclick = () => {
  state.selected = null
  currentView = 'home'
  sidebar()
  closeMobile()
}
function trafficRows() {
  const list = $('trafficList')
  if (!list) return
  const filter = $('trafficSearch').value.toUpperCase().trim()
  const v = globe.center()
  const rows = state.data.flights
    .filter((o) => o.name.includes(filter) || o.aircraft?.toUpperCase().includes(filter))
    .sort((a, b) => distance(a, v) - distance(b, v))
  $('trafficTotal').textContent = rows.length + ' results'
  if ($('boardDate'))
    $('boardDate').textContent = status.flights?.snapshot
      ? 'Snapshot ' + snapshotDate(status.flights.at)
      : ''
  const available = state.data.flights.length > 0
  const msg = available
    ? 'No matching flights'
    : !status.flights
      ? 'Looking for aircraft…'
      : status.flights.failed || status.flights.stale
        ? 'Flight reports are temporarily unavailable. Try again in Data sources.'
        : 'No reports near this view. Move the globe to another region.'
  list.innerHTML = rows.map(row).join('') || empty(msg)
  wireRows(list, rows)
}

const updateLocator = attachNavigator($('world'), (lat, lon) => {
  state.stopFollowing()
  state.auto = false
  $('rotate').classList.remove('active')
  globe.fly(lat, lon, globe.center().zoom)
})
$('mobileMap').onclick = () => {
  currentView = 'home'
  sidebar()
  sheet('navigator')
}
function measure(enable) {
  $('measure').classList.toggle('active', enable)
  $('measure').setAttribute('aria-pressed', String(enable))
  $('range').hidden = !enable
  $('earth').style.cursor = enable ? 'crosshair' : 'grab'
  state.measure = null
  if (enable) {
    closeMobile()
    state.auto = false
    $('rotate').classList.remove('active')
    $('talk').hidden = true
    state.selected = null
    currentView = 'home'
    sidebar()
    $('reading').textContent = 'Select a starting point'
    $('clearRange').hidden = true
    state.measure = {
      points: [],
      route: null,
      add(point) {
        if (this.points.length === 2) {
          this.points = []
          this.route = null
        }
        this.points.push(point)
        $('clearRange').hidden = false
        if (this.points.length === 2) {
          this.route = measureArc(...this.points)
          const { km, heading } = this.route
          $('reading').textContent =
            km.toLocaleString('en', { maximumFractionDigits: 1 }) +
            ' km' +
            (heading == null ? '' : '  /  ' + heading + '° initial bearing')
        } else $('reading').textContent = 'Select the end point'
        globe.refresh()
      },
    }
  }
  globe.refresh()
}
$('measure').onclick = () => measure(!state.measure)
$('closeRange').onclick = () => measure(false)
$('clearRange').onclick = () => measure(true)
let waitMove,
  previous = ''
const compactQuery = matchMedia('(max-width:600px)')
function searchLabel() {
  $('search').placeholder = compactQuery.matches
    ? 'Search Earth…'
    : 'Search places, flights, satellites…'
}
compactQuery.onchange = searchLabel
searchLabel()
function move(v) {
  const pos = gps(v),
    stamp = pos + ':' + v.zoom.toFixed(1)
  $('coords').textContent = pos
  $('scale').textContent = v.zoom.toFixed(1) + '×'
  if (previous === stamp) return
  previous = stamp
  updateLocator(v)
  clearTimeout(waitMove)
  waitMove = setTimeout(() => {
    if (!state.auto) {
      if (currentView === 'traffic') trafficRows()
      if (state.layers.air) airLayer()
      if (state.layers.flights) flights()
      if (state.layers.weather) weatherLayer()
    }
  }, 700)
}
function home() {
  if (state.measure) measure(false)
  state.selected = null
  currentView = 'home'
  details = null
  state.auto = false
  $('rotate').classList.remove('active')
  globe.fly(37, 20, 1)
  sidebar()
  closeMobile()
}
function closeMobile() {
  document.body.removeAttribute('data-sheet')
}
function sheet(name) {
  if (document.body.dataset.sheet === name) closeMobile()
  else document.body.dataset.sheet = name
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (state.layers.flights) flights()
    load('quakes')
    load('events')
    load('satellites')
    refreshExtras()
  }
})
function tick() {
  if (!pages && state.data.flights.some((o) => Date.now() - o.time > 240000)) {
    state.data.flights = state.data.flights.filter((o) => Date.now() - o.time <= 240000)
    if (!state.data.flights.length && status.flights) status.flights.stale = true
    updateStatus()
    trafficRows()
  }
  if (state.selected?.type === 'flights') {
    const o = state.selected,
      p = flightPosition(o)
    if (!o.snapshot && Date.now() - o.time > 240000) {
      state.stopFollowing()
      state.selected = null
      openTraffic()
      toast('Flight report expired')
    } else {
      if ($('tracking')) $('tracking').textContent = gps(p)
      if (state.following) globe.fly(p.lat, p.lon, globe.center().zoom)
    }
  }
  $('utc').firstChild.textContent = new Date().toISOString().slice(11, 19)
  all('[data-age]').forEach((t) => (t.textContent = age(+t.dataset.age)))
  const t = $('timeHere')
  if (t) t.textContent = clock(Date.now(), t.dataset.zone)
  if (state.selected?.type === 'satellites' && $('tracking')) {
    const o = state.selected
    $('tracking').textContent = gps(o)
    if ($('alt')) $('alt').textContent = Math.round(o.alt).toLocaleString() + ' km'
  }
}
setInterval(tick, 1000)
tick()
const stat = (name, v, id = '') =>
  `<div class="stat"><small>${name}</small><strong id="${id}">${html(v)}</strong></div>`
function symbol(o) {
  const [_, icon, color] = catalog[o.type] || ['', 'MapPin', '#61dcff']
  const img =
    o.type === 'events'
      ? /storm/i.test(o.kind)
        ? 'CloudLightning'
        : /volcano/i.test(o.kind)
          ? 'Mountain'
          : 'Flame'
      : icon
  return `<span class="symbol" style="--c:${color}">${ic(img, 18)}</span>`
}
function itemText(o) {
  switch (o.type) {
    case 'airports':
      return [o.code + ' · ' + o.city, o.name]
    case 'air':
      return [o.name, 'US AQI ' + o.us_aqi + ' · Model estimate']
    case 'buoys':
      return [o.name, 'Marine observation']
    case 'quakes':
      return ['M' + o.mag.toFixed(1) + ' earthquake', o.name]
    case 'events':
      return [o.kind.replace(/s$/, ''), o.name]
    case 'flights':
      return [o.name, Math.round(o.alt).toLocaleString() + ' ft  ·  ' + Math.round(o.speed) + ' kt']
    case 'satellites':
      return [o.name, Math.round(o.alt) + ' km  ·  Orbit estimate']
    case 'weather':
      return [o.name, state.temp(o.temp)]
    default:
      return [
        o.name,
        [o.region !== o.name ? o.region : '', o.country].filter(Boolean).join(', ') || gps(o),
      ]
  }
}
function row(o, i) {
  const [title, sub] = itemText(o)
  return `<button class="item" data-item="${i}" title="${html(sub)}">${symbol(o)}<span class="itemText"><b>${html(title)}</b><small>${html(sub)}</small></span>${o.time ? `<time data-age="${o.time}">${age(o.time)}</time>` : ic('ChevronRight', 15)}</button>`
}
function wireRows(parent, rows) {
  parent
    .querySelectorAll('[data-item]')
    .forEach((b) => (b.onclick = () => select(rows[+b.dataset.item])))
}
const empty = (s) => `<div class="empty">${s}</div>`
function sideHeader(name, icon) {
  return `<div class="panelTitle">${ic(icon, 18)}${name}${btn('backSide', 'X', 'Close panel')}</div>`
}
let collapsed = false
function sidebar() {
  const side = $('side')
  const flightFocus =
    currentView === 'traffic' || (currentView === 'detail' && state.selected?.type === 'flights')
  if (!!state.flightFocus !== flightFocus) {
    state.flightFocus = flightFocus
    document.body.classList.toggle('airspace', flightFocus)
    globe.refresh()
  }
  if (state.selected?.type !== 'flights') state.stopFollowing()
  $('right').dataset.view = currentView
  if (currentView === 'traffic') {
    side.innerHTML =
      sideHeader('Flight board', 'Plane') +
      `<div class="trafficFilter"><small id="boardDate" ${pages ? '' : 'hidden'}></small><input id="trafficSearch" autocomplete="off" placeholder="Callsign or aircraft type" aria-label="Filter flights"><small>Nearest first <span id="trafficTotal"></span></small></div><div class="scroll" id="trafficList"></div>`
    $('backSide').onclick = () => {
      currentView = 'home'
      sidebar()
      closeMobile()
    }
    $('trafficSearch').oninput = () => {
      trafficRows()
      $('trafficList').scrollTop = 0
    }
    trafficRows()
    return
  }
  if (currentView === 'detail' && state.selected) {
    renderDetail()
    return
  }
  let list
  if (currentView === 'home') {
    const q = state.data.quakes,
      e = state.data.events
    list = [q[0] || e[2], e[0] || q[2], q[1] || e[1]]
      .filter(Boolean)
      .sort((a, b) => b.time - a.time)
    side.innerHTML = `<button id="collapse" class="panelTitle" aria-expanded="${!collapsed}">${ic('Activity', 19)}Global activity${ic('ChevronDown', 16)}</button>${collapsed ? '' : `<div class="mini">${list.map(row).join('') || empty(status.quakes && status.events ? 'No recent reports available' : 'Checking the latest reports…')}</div><button id="allEvents">View all events ${ic('ArrowRight', 15)}</button>`}`
    $('collapse').onclick = () => {
      collapsed = !collapsed
      sidebar()
    }
    if ($('allEvents'))
      $('allEvents').onclick = () => {
        currentView = 'feed'
        tab = 'all'
        sidebar()
      }
  } else {
    const isSaved = currentView === 'saved'
    list = isSaved
      ? saved
      : tab === 'all'
        ? [...state.data.quakes, ...state.data.events].sort((a, b) => b.time - a.time)
        : state.data[tab]
    side.innerHTML =
      sideHeader(isSaved ? 'Saved places' : 'Global activity', isSaved ? 'Bookmark' : 'Activity') +
      (isSaved
        ? ''
        : `<div class="tabs">${[
            ['all', 'All'],
            ['quakes', 'Quakes'],
            ['events', 'Events'],
          ]
            .map(
              ([k, label]) =>
                `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${label}</button>`,
            )
            .join('')}</div>`) +
      `<div class="scroll">${list.map(row).join('') || empty(isSaved ? 'Select a place and use the bookmark to save it here.' : 'No reports available.')}</div>`
    $('backSide').onclick = () => {
      currentView = 'home'
      sidebar()
      closeMobile()
    }
    all('[data-tab]').forEach(
      (b) =>
        (b.onclick = () => {
          tab = b.dataset.tab
          sidebar()
        }),
    )
  }
  wireRows(side, list)
}
const isPlace = (o) => ['place', 'weather'].includes(o?.type)
const same = (p, o) => Math.abs(p.lat - o.lat) < 0.01 && Math.abs(p.lon - o.lon) < 0.01
function renderDetail() {
  const o = state.selected,
    [title, sub] = itemText(o),
    w = details
  let body = ''
  if (['air', 'airports', 'buoys'].includes(o.type)) body = extraFacts(o, stat, html, link, clock)
  else if (isPlace(o)) {
    body = !w
      ? empty('Checking local weather…')
      : w.error
        ? empty('Weather is unavailable for this point.')
        : `
  <div class="conditions">${ic(weatherIcon(w), 34)}<strong>${state.temp(w.temperature_2m)}</strong><div>${conditions(w)}<small><time id="timeHere" data-zone="${html(w.zone)}">${clock(Date.now(), w.zone)}</time> local</small></div></div>
  <div class="facts">${stat('Feels like', state.temp(w.apparent_temperature))}${stat('Humidity', w.relative_humidity_2m + '%')}${stat('Wind', w.wind_speed_10m + ' km/h')}${stat('Precipitation', w.precipitation + ' mm')}</div>
  <small>${w.stale ? 'Cached · ' : ''}Open-Meteo · ${html(w.time.replace('T', ' '))}</small>`
  } else if (o.type === 'satellites') {
    body = `<div class="facts">${stat('Altitude', Math.round(o.alt) + ' km', 'alt')}${stat('Velocity', o.speed?.toFixed(2) + ' km/s')}${stat('Orbit', Math.round(o.period / 60000) + ' min')}${stat('NORAD ID', o.id)}</div><small>SGP4 estimate · Elements dated ${html(o.epoch.slice(0, 10))}</small>`
  } else if (o.type === 'flights') {
    body = `<div class="facts">${stat('Altitude', o.alt.toLocaleString() + ' ft')}${stat('Ground speed', Math.round(o.speed) + ' kt')}${stat('Track', Math.round(o.heading) + '°')}${stat('Type', o.aircraft || 'Unknown')}</div><small>ADS-B · ${o.snapshot ? 'Snapshot ' + snapshotDate(o.time) : 'Last report ' + clock(o.time) + ' UTC<br>Position estimated for up to 90 seconds.'}</small>
    <div class="flightActions"><button ${o.snapshot ? 'hidden' : ''} id="followFlight"  aria-pressed="${!!state.following}">${state.following ? 'Stop following' : 'Follow flight'}</button><button id="backTraffic">Flight board</button></div>`
  } else {
    body = `<div class="facts">${o.mag ? stat('Depth', o.depth.toFixed(1) + ' km') : ''}${stat('Reported', new Date(o.time).toISOString().slice(0, 16).replace('T', ' ') + ' UTC')}</div>${o.url?.startsWith('https://') ? link(o.url, o.mag ? 'USGS report' : 'NASA event record') : ''}`
  }
  const forecast = state.data.aurora[0]
  if (isPlace(o) && state.layers.aurora && forecast) {
    body += `<div class="facts">${stat('Aurora strength', strength(forecast, o) + ' / 100')}${stat(status.aurora?.stale ? 'Cached forecast' : 'Forecast', clock(forecast.time) + ' UTC')}</div><small>NOAA OVATION · Visibility also depends on darkness and cloud cover.</small>`
  }
  $('side').innerHTML =
    sideHeader(
      isPlace(o) ? 'Location' : catalog[o.type][0],
      isPlace(o) ? 'MapPin' : catalog[o.type][1],
    ) +
    `
 <div class="detail"><div class="detailTop"><h2>${html(title)}</h2>${isPlace(o) ? btn('favorite', 'Bookmark', 'Save or remove place', saved.some((p) => same(o, p)) ? 'active' : '') : ''}</div>
 <p>${html(sub)}</p><small id="tracking">${gps(o)}</small>${body}
 <button class="askHere" id="askHere">${star}Ask about this ${ic('ArrowRight', 15)}</button></div>`
  $('backSide').onclick = () => {
    currentView = 'home'
    state.selected = null
    sidebar()
    closeMobile()
    globe.refresh()
  }
  if ($('followFlight')) {
    $('backTraffic').onclick = openTraffic
    $('followFlight').onclick = () => {
      if (state.following) return state.stopFollowing()
      state.following = true
      const p = flightPosition(o)
      globe.fly(p.lat, p.lon, Math.max(globe.center().zoom, 4))
      $('followFlight').textContent = 'Stop following'
      $('followFlight').setAttribute('aria-pressed', 'true')
    }
  }
  if ($('favorite'))
    $('favorite').onclick = () => {
      if (saved.some((p) => same(o, p))) {
        saved = saved.filter((p) => !same(o, p))
        toast('Removed from saved places')
      } else {
        saved.unshift({ ...o, type: 'place' })
        toast('Place saved')
      }
      persist('saved', saved)
      renderDetail()
    }
  $('askHere').onclick = () => {
    closeMobile()
    $('ask').value = 'Tell me about ' + (o.type === 'quakes' ? sub : o.name)
    $('ask').focus()
  }
}
async function select(o, fromChat = false) {
  if (state.measure) measure(false)
  $('suggestions').hidden = true
  $('search').value = ''
  $('clearSearch').hidden = true
  $('search').blur()
  if (!o) {
    closeMobile()
    if (currentView !== 'home') {
      currentView = 'home'
      state.selected = null
      sidebar()
    }
    return
  }
  state.auto = false
  $('rotate').classList.remove('active')
  if (!isPlace(o) && !state.layers[o.type]) toggleLayer(o.type)
  state.stopFollowing()
  state.selected = o
  currentView = 'detail'
  details = null
  globe.fly(o.lat, o.lon, o.type === 'satellites' ? 1.24 : o.type === 'flights' ? 4 : 1.68)
  if (innerWidth < 820 && !fromChat) {
    document.body.dataset.sheet = 'right'
    $('talk').hidden = true
  }
  sidebar()
  if (isPlace(o)) {
    const d = await weather(o).catch(() => ({ error: true }))
    if (state.selected === o && currentView === 'detail') {
      details = d
      renderDetail()
    }
  }
}
function updateStatus() {
  const on = keys.filter((k) => state.layers[k] && !['airports', 'plates'].includes(k))
  const snapshots = on.filter((k) => status[k]?.snapshot).length
  const online = on.filter((k) => status[k]?.at && !status[k].stale && !status[k].partial)
  $('connection').textContent = !navigator.onLine
    ? 'Offline'
    : !on.length
      ? 'Paused'
      : online.length === on.length
        ? snapshots
          ? 'Mixed'
          : 'Live'
        : online.length
          ? 'Partial'
          : on.some((k) => !status[k])
            ? 'Connecting'
            : 'Offline'
  $('signal').classList.toggle('ok', navigator.onLine && online.length === on.length && !!on.length)
  for (const k of keys) {
    const count = $('count-' + k)
    count
      .closest('button')
      .classList.toggle(
        'degraded',
        !!state.layers[k] && !!(status[k]?.failed || status[k]?.stale || status[k]?.partial),
      )
    count.textContent = !state.layers[k]
      ? ''
      : status[k]?.failed
        ? '—'
        : status[k]?.at
          ? k === 'aurora'
            ? clock(state.data.aurora[0].time) + 'Z'
            : state.data[k].length.toLocaleString()
          : '…'
  }
}
function applyData(key, r, v) {
  state.data[key] = v
  status[key] = r
  if (key === 'flights') {
    trafficRows()
    updateLegend()
  }
  if (key === 'aurora' && currentView === 'detail' && isPlace(state.selected)) renderDetail()
  if (['air', 'aurora', 'plates', 'buoys', 'airports', 'weather'].includes(key)) updateLegend()
  updateStatus()
  globe.refresh()
  if (['quakes', 'events'].includes(key) && ['home', 'feed'].includes(currentView)) sidebar()
  if (state.selected?.type === key) {
    const refreshed = v.find((x) => x.id === state.selected.id)
    if (refreshed) {
      state.selected = refreshed
      if (currentView === 'detail') renderDetail()
    }
  }
}
async function load(k) {
  try {
    const local = ['airports', 'plates'].includes(k)
    const r = local
      ? {
          value: await fetch(import.meta.env.BASE_URL + 'data/' + k + '.json').then((r) =>
            r.json(),
          ),
          at: Date.now(),
          local: true,
        }
      : await api(k)
    if (k === 'plates') {
      applyData(k, r, r.value)
      return
    }
    if (k === 'aurora') {
      if (r.value.time < Date.now() - 1800000) r.stale = true
      applyData(k, r, auroraGrid(r.value))
      return
    }
    let v = r.value.map((o) => (k === 'satellites' ? makeSat(o) : { ...o, type: k }))
    if (k === 'satellites')
      v = v.map((o) => Object.assign(o, satPosition(o, Date.now()))).filter((o) => isFinite(o.lat))
    else if (!local) v.sort((a, b) => b.time - a.time)
    applyData(k, r, v)
  } catch {
    const retained = state.data[k].length > 0
    applyData(k, { ...status[k], failed: !retained, stale: true }, state.data[k])
    if (state.layers[k])
      toast(catalog[k][0] + (retained ? ' · Showing last readings' : ' · Source unavailable'))
  }
}
let fRequest = 0,
  flightKey = '',
  flightAt = 0
async function flights() {
  if (!state.layers.flights) return
  if (pages) {
    if (status.flights?.snapshot) return
    try {
      const r = await api('flights')
      applyData(
        'flights',
        r,
        r.value.map((o) => ({ ...o, type: 'flights', snapshot: true })),
      )
    } catch {
      applyData('flights', { failed: true }, [])
    }
    return
  }
  const { lat, lon, zoom } = globe.center()
  const locs = [[lat, lon]]
  if (zoom < 2.8) {
    const separation = zoom < 1.25 ? 21 : 10
    for (const [a, b] of [
      [0.64, -0.85],
      [0.1, 0.52],
      [-0.56, 1.65],
      [-0.15, -1.2],
      [0.48, -0.3],
      [0.9, 0.84],
    ])
      locs.push([lat + a * separation, lon + b * separation])
  }
  const parts = locs.map(
    ([a, b]) =>
      'lat=' +
      Math.min(89, Math.max(-89, Math.round(a))) +
      '&lon=' +
      Math.round(((b + 540) % 360) - 180),
  )
  if (parts.join() === flightKey && Date.now() - flightAt < 80000) return
  flightKey = parts.join()
  flightAt = Date.now()
  const n = ++fRequest
  const retained = state.data.flights.filter((o) => distance(o, { lat, lon }) < 5000)
  const rows = []
  let failed = 0
  const update = () => {
    if (n !== fRequest) return
    const entries = [
      ...new Map(
        [...retained, ...rows.flatMap((r) => r.value)]
          .filter((o) => Date.now() - o.time < 240000)
          .map((o) => [o.id, { ...o, type: 'flights' }]),
      ).values(),
    ]
    if (rows.length || entries.length)
      applyData(
        'flights',
        {
          at: rows[0]?.at || status.flights?.at,
          stale: !rows.length || rows.some((r) => r.stale),
          partial: failed > 0,
        },
        entries,
      )
    else applyData('flights', { failed: true }, [])
  }
  let next = 0
  async function sample() {
    while (n === fRequest && next < parts.length && state.layers.flights) {
      const tile = parts[next++]
      try {
        rows.push(await api('flights?' + tile))
        update()
      } catch {
        failed++
      }
      if (next < parts.length) await new Promise((ok) => setTimeout(ok, 1050))
    }
  }
  await sample()
  update()
}
let wRequest = 0
async function weatherLayer() {
  const id = ++wRequest,
    v = globe.center()
  const targets = [...cities].sort((a, b) => distance(v, a) - distance(v, b)).slice(0, 9)
  const points = await Promise.all(
    targets.map(async (o) => {
      try {
        let w = await weather(o)
        return { ...o, type: 'weather', temp: w.temperature_2m, stale: w.stale }
      } catch {
        return null
      }
    }),
  )
  if (id === wRequest) {
    const ok = points.filter(Boolean)
    applyData(
      'weather',
      ok.length
        ? { at: Date.now(), stale: ok.some((o) => o.stale), partial: ok.length < 9 }
        : { failed: true },
      ok,
    )
  }
}
function distance(a, b) {
  const d = Math.PI / 180
  return (
    6371 *
    Math.acos(
      Math.min(
        1,
        Math.sin(a.lat * d) * Math.sin(b.lat * d) +
          Math.cos(a.lat * d) * Math.cos(b.lat * d) * Math.cos((a.lon - b.lon) * d),
      ),
    )
  )
}
function toggleLayer(k) {
  if (state.flightFocus) {
    state.selected = null
    currentView = 'home'
    sidebar()
  }
  state.layers[k] = !state.layers[k]
  document
    .querySelector('[data-layer="' + k + '"]')
    .setAttribute('aria-checked', String(state.layers[k]))
  persist('layers', state.layers)
  globe.refresh()
  updateStatus()
  if (k === 'aurora' && currentView === 'detail' && isPlace(state.selected)) renderDetail()
  if (k === 'weather' && state.layers[k]) weatherLayer()
  if (k === 'air' && state.layers[k]) airLayer()
  if (
    ['plates', 'buoys', 'airports', 'aurora'].includes(k) &&
    state.layers[k] &&
    (!status[k]?.at ||
      status[k]?.stale ||
      (!status[k]?.local && Date.now() - status[k].at > 360000))
  )
    load(k)
  updateLegend()
  if (k === 'flights') {
    if (state.layers[k]) {
      flightKey = ''
      flights()
    } else {
      fRequest++
      if (currentView === 'traffic') {
        currentView = 'home'
        sidebar()
      }
    }
  }
  if (state.selected?.type === k && !state.layers[k]) {
    state.selected = null
    currentView = 'home'
    sidebar()
  }
}

const sourceLabels = {
  ...newSources,
  flights: [
    'ADS-B.lol',
    'https://www.adsb.lol/docs/open-data/free-adsb-api',
    pages
      ? 'Recorded aircraft positions at build time. Coverage varies by region.'
      : 'Airliner sample near the view centre. Trails show heading.',
  ],
  satellites: [
    'CelesTrak',
    'https://celestrak.org/',
    'Estimated from station, weather and science elements.',
  ],
  quakes: [
    'USGS',
    'https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php',
    'Magnitude 4.5+ over the past day.',
  ],
  events: [
    'NASA EONET',
    'https://eonet.gsfc.nasa.gov/docs/v3',
    'Latest point for up to 100 open natural events.',
  ],
  weather: [
    'Open-Meteo',
    'https://open-meteo.com/',
    'Modelled current conditions for nearby cities.',
  ],
}
function modal(kind) {
  $('dialogBody').innerHTML =
    `<div class="panelTitle">${ic(kind === 'sources' ? 'Radio' : 'Settings2')}${kind === 'sources' ? 'Data sources' : 'Settings'}${btn('closeDialog', 'X', 'Close')}</div>` +
    (kind === 'sources'
      ? '<button id="reload" class="askHere">' +
        ic('RefreshCw', 16) +
        'Refresh feeds</button>' +
        [...keys, 'kp']
          .map((k) => {
            const [label, url, desc] = sourceLabels[k],
              m = status[k]
            return `<div class="source">${link(url, label)}<small>${!state.layers[k] && k !== 'kp' ? 'Layer off' : m?.failed ? 'Unavailable' : m?.local ? 'Built in' : m?.snapshot ? 'Snapshot · ' + snapshotDate(m.at) : m?.at ? (m.stale ? 'Cached · ' : m.partial ? 'Partial · ' : '') + age(m.at) : 'Connecting…'}</small><p>${desc}</p></div>`
          })
          .join('') +
        `<p class="note">For exploration only. Reports may be incomplete or delayed. Weather and place search use Open-Meteo and GeoNames. Flight data © ADS-B.lol contributors, ODbL 1.0. Imagery from ${link('https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/', 'NASA')}. Daylight and cloud texture are illustrative.</p>`
      : `<div class="preferences">${[
          ['labels', 'City names'],
          ['borders', 'Country borders'],
          ['grid', 'Coordinate grid'],
          ['compass', 'Globe markings'],
          ['motion', 'Smooth motion'],
        ]
          .map(
            ([key, label]) =>
              `<button data-setting="${key}" class="layer" role="switch" aria-checked="${state[key]}">${label}${toggled()}</button>`,
          )
          .join('')}
 <button id="units" class="layer">Temperature <b>°${state.unit} ${ic('RotateCw', 14)}</b></button></div>
 <p class="note">Drag to rotate, scroll or pinch to zoom. Select a marker or click anywhere on Earth to explore. Press / to search.</p>
 <button class="askHere" id="moreSources">${ic('Info')}Data sources${ic('ArrowRight', 16)}</button>`)
  if ($('reload'))
    $('reload').onclick = async () => {
      $('reload').disabled = true
      $('reload').textContent = 'Checking…'
      await refreshAll()
      if ($('modal').open && $('reload')) modal('sources')
    }
  $('closeDialog').onclick = () => $('modal').close()
  if (!$('modal').open) $('modal').showModal()
  all('[data-setting]').forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.setting
        state[k] = !state[k]
        persist(k, state[k])
        b.setAttribute('aria-checked', String(state[k]))
        globe.refresh()
      }),
  )
  if ($('units')) {
    $('units').onclick = () => {
      state.unit = state.unit === 'C' ? 'F' : 'C'
      persist('unit', state.unit)
      modal('settings')
      sidebar()
      globe.refresh()
    }
    $('moreSources').onclick = () => modal('sources')
  }
}
function showResults(list, label) {
  results = list.slice(0, 8)
  $('suggestions').hidden = false
  $('suggestions').innerHTML = `<div class="eyebrow">${label}</div>` + results.map(row).join('')
  wireRows($('suggestions'), results)
}
let searchTimer
function suggest() {
  const q = $('search').value.trim(),
    id = ++searchId
  $('clearSearch').hidden = !q
  clearTimeout(searchTimer)
  if (!q) {
    showResults(
      [
        ...saved,
        ...cities.filter((c) => ['London', 'Tokyo', 'Auckland', 'New York'].includes(c.name)),
      ].slice(0, 5),
      'Quick access',
    )
    return
  }
  showResults([], 'Searching…')
  searchTimer = setTimeout(async () => {
    const list = await searchPlaces(q)
    if (searchId === id && document.activeElement === $('search'))
      showResults(list, list.length ? 'Results' : 'No matches · Try a city or coordinates')
  }, 250)
}
$('search').onfocus = () => {
  $('talk').hidden = true
  closeMobile()
  suggest()
}
$('search').oninput = suggest
$('clearSearch').onclick = () => {
  $('search').value = ''
  $('search').focus()
  suggest()
}
$('search').onkeydown = async (e) => {
  if (e.key === 'Enter') {
    const q = $('search').value.trim()
    const list = results.length ? results : await searchPlaces(q)
    if (list.length && $('search').value.trim() === q) select(list[0])
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    $('suggestions').querySelector('button')?.focus()
  }
}
$('suggestions').onkeydown = (e) => {
  if (/^Arrow(Up|Down)$/.test(e.key)) {
    e.preventDefault()
    const buttons = all('#suggestions button'),
      i = buttons.indexOf(e.target) + (e.key === 'ArrowUp' ? -1 : 1)
    ;(buttons[i] || $('search')).focus()
  }
}
function conversation() {
  $('talk').hidden = false
  $('talk').innerHTML =
    `<div class="panelTitle">${star}Ask Atlas<small>${ai ? 'Local AI' : 'Data guide'}</small>${btn('closeTalk', 'X', 'Close Atlas')}</div>
 <div class="messages" aria-live="polite">${chat.length ? chat.map((m) => `<p class="${m.me ? 'mine' : 'reply'}">${html(m.text)}</p>`).join('') : `<p>Explore a place or ask about the latest observations.</p>${['What’s the weather in Tokyo?', 'Where is the ISS?', 'Show the strongest earthquake today'].map((q) => `<button class="prompt">${q} ${ic('ArrowUpRight', 15)}</button>`).join('')}`}</div>
 <div class="disclaimer">${ai ? 'AI runs locally and can make mistakes.' : 'Data guide · Local AI unavailable.'}<button id="resetChat">Clear</button></div>`
  $('closeTalk').onclick = () => {
    $('talk').hidden = true
    $('ask').blur()
  }
  $('resetChat').onclick = () => {
    chat = []
    askId++
    conversation()
  }
  all('.prompt').forEach((b) => (b.onclick = () => ask(b.textContent.trim())))
  const box = document.querySelector('.messages')
  box.scrollTop = box.scrollHeight
}
async function answer(q) {
  const lower = q.toLowerCase()
  if (/\b(kp|space weather|geomagnetic)\b/.test(lower)) {
    const last = status.kp?.value?.at(-1)
    return last
      ? 'NOAA’s latest estimated planetary Kp is ' +
          last[1] +
          ' out of 9, at ' +
          clock(last[0]) +
          ' UTC (' +
          age(last[0]) +
          ').'
      : 'NOAA space weather data is unavailable.'
  }
  if (/\baurora|northern lights|southern lights/.test(lower)) {
    const p = await showPole(/southern|south pole|australis/.test(lower) ? -1 : 1)
    return p
      ? 'Showing the NOAA aurora forecast for ' +
          clock(p.time) +
          ' UTC. Brighter regions have stronger modelled activity. Local visibility also depends on darkness and cloud cover.'
      : 'The NOAA aurora forecast is unavailable.'
  }
  if (/air quality|\baqi\b|pm2\.5/.test(lower)) {
    const where = q.match(/\b(?:in|near|over|for)\s+([^?!]+)[?!]?$/i)?.[1]
    const p = where
      ? (await searchPlaces(where))[0]
      : state.selected || { ...globe.center(), name: 'Map centre' }
    if (!p) return 'I couldn’t find that location.'
    const sample = (await fetchAir([p])).points[0]
    if (!sample) return 'No air quality model data is available for that location.'
    select(sample, true)
    return (
      sample.name +
      ' · Modelled US AQI ' +
      sample.us_aqi +
      '. PM2.5 ' +
      (sample.pm2_5 ?? 'unavailable') +
      ' µg/m³. CAMS via Open-Meteo, ' +
      clock(sample.time) +
      ' UTC.'
    )
  }
  if (/\b(iss|space station|hubble|tiangong)\b/.test(lower)) {
    const o = state.data.satellites.find(
      (o) =>
        o.name.toLowerCase() ===
        (lower.includes('hubble') ? 'hubble' : lower.includes('tiangong') ? 'tiangong' : 'iss'),
    )
    if (!o) return 'Orbital data is unavailable right now.'
    select(o, true)
    return (
      o.name +
      ' is near ' +
      gps(o) +
      ', about ' +
      Math.round(o.alt) +
      ' km above Earth. Its speed is ' +
      o.speed.toFixed(1) +
      ' km/s. This is an estimate from CelesTrak orbital data.'
    )
  }
  if (/earthquake|quake|seismic/.test(lower) && !/why|cause|how do/.test(lower)) {
    const list = state.data.quakes,
      top = /biggest|strongest|highest|largest/.test(lower)
        ? [...list].sort((a, b) => b.mag - a.mag)[0]
        : list[0]
    if (!top) return 'No USGS records are available right now.'
    select(top, true)
    return (
      'USGS lists ' +
      list.length +
      ' earthquakes of magnitude 4.5 or higher in the past day. The ' +
      (top === list[0] ? 'latest' : 'strongest') +
      ' was M' +
      top.mag +
      ' at ' +
      top.name +
      ' (' +
      clock(top.time) +
      ' UTC).'
    )
  }
  if (
    /\b(wildfire|volcano|storm|cyclone|natural event)s?\b/.test(lower) &&
    /show|latest|active|where/.test(lower)
  ) {
    const key = lower.match(/wildfire|volcano|storm|cyclone/)?.[0] || ''
    const o = state.data.events.find((o) => (o.name + ' ' + o.kind).toLowerCase().includes(key))
    if (!o) return 'No matching open event was found in the NASA feed.'
    select(o, true)
    return (
      'NASA EONET lists ' +
      o.name +
      ' near ' +
      gps(o) +
      '. The latest observation is dated ' +
      new Date(o.time).toISOString().slice(0, 10) +
      '.'
    )
  }
  const call = state.data.flights.find((o) => lower.includes(o.name.toLowerCase()))
  if (call) {
    select(call, true)
    return (
      call.name +
      ' was reported at ' +
      call.alt.toLocaleString() +
      ' ft and ' +
      Math.round(call.speed) +
      ' kt near ' +
      gps(call) +
      ' at ' +
      (call.snapshot ? snapshotDate(call.time) : clock(call.time) + ' UTC') +
      '.'
    )
  }
  const cleanQuestion = q
    .replace(/[?.!]$/, '')
    .replace(/\s+(?:today|right now|now|currently|like)$/i, '')
  const tail = cleanQuestion.split(
    /\b(?:in|over|near|about|around|visit|to|of|at|is|for|show me|show)\s+/i,
  )
  const placeHint = (tail.length > 1 ? tail.at(-1) : '').trim()
  const normalize = (t) =>
    ' ' +
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}]+/gu, ' ') +
    ' '
  const named = cities.find((c) => normalize(lower).includes(normalize(c.name)))
  const isWx =
    /weather|\bwind\b|temperature|raining|\brain\b|humidity|how hot|how cold|time (is|in)/.test(
      lower,
    )
  let place = named || state.selected
  if (
    !named &&
    placeHint &&
    !/^(here|this|it|there|the world|this place|this location)$/i.test(placeHint)
  ) {
    const found = await searchPlaces(placeHint)
    if (found.length) place = found[0]
    else if (isWx)
      return 'I couldn’t identify that place. Try searching for the city, then ask about the weather.'
  }
  if (place && place !== state.selected) select(place, true)
  if (/^(show|go to|fly to|where is|locate)\b/i.test(q) && placeHint && place && !isWx)
    return (
      [place.name, place.country].filter(Boolean).join(', ') +
      ' · ' +
      gps(place) +
      '. I’ve centred the globe there.'
    )
  let info = '',
    o = place || { ...globe.center(), name: 'the globe centre' }
  if (isWx || isPlace(o)) {
    try {
      const w = await weather(o)
      info = `${o.name} · ${clock(Date.now(), w.zone)} local time. ${conditions(w)}, ${state.temp(w.temperature_2m)}. Feels like ${state.temp(w.apparent_temperature)} with ${w.relative_humidity_2m}% humidity and ${w.wind_speed_10m} km/h wind. ${w.stale ? 'Cached ' : ''}Open-Meteo, ${w.time.replace('T', ' ')} local.`
      if (isWx) return info
    } catch {
      if (isWx) return 'Weather is unavailable for this spot. Try again later.'
    }
  }
  if (/\bflight(s)?\b/.test(lower) && !/\bwhy\b/.test(lower))
    return (
      'There are ' +
      state.data.flights.length +
      (pages
        ? ' aircraft in the recorded ADS-B sample.'
        : ' aircraft in the current ADS-B sample.') +
      ' Zoom in on an airport and select a cyan plane to inspect its last report. This is partial coverage.'
    )
  if (ai) {
    const context = JSON.stringify({
      focus: place
        ? { name: place.name, country: place.country, location: gps(place), kind: place.type }
        : undefined,
      observations: info,
      recent: chat.slice(-6, -2).map((o) => o.text.slice(0, 240)),
    })
    try {
      return (
        await api('ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: q, context }),
        })
      ).answer
    } catch {}
  }
  return (
    info ||
    'Try asking for the weather in a city, the strongest earthquake in the past day, or the current position of the ISS.'
  )
}
async function ask(q) {
  if (!q.trim()) return
  const id = ++askId
  $('ask').value = ''
  if (chat.at(-1)?.pending) chat.pop()
  chat.push({ text: q, me: true }, { text: 'Checking…', pending: true })
  conversation()
  const text = await answer(q.trim()).catch(() => 'I couldn’t reach that source. Please try again.')
  if (id !== askId) return
  chat[chat.length - 1] = { text }
  if (!$('talk').hidden) conversation()
}
$('ask').onfocus = () => {
  closeMobile()
  conversation()
}
$('question').onsubmit = (e) => {
  e.preventDefault()
  if ($('ask').value.trim()) ask($('ask').value)
  else $('ask').focus()
}
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.searchBox')) $('suggestions').hidden = true
  if (!e.target.closest('#assistant')) $('talk').hidden = true
})
window.addEventListener('keydown', (e) => {
  if (
    e.key?.toLowerCase() === 'm' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !$('modal').open &&
    e.target.tagName !== 'INPUT' &&
    !e.repeat
  )
    measure(!state.measure)
  if (e.key === 'Escape') {
    if (state.measure) measure(false)
    $('talk').hidden = $('suggestions').hidden = true
    document.activeElement.blur()
    closeMobile()
  }
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && !$('modal').open) {
    e.preventDefault()
    $('search').focus()
  }
})
all('[data-layer]').forEach((b) => (b.onclick = () => toggleLayer(b.dataset.layer)))
all('[data-mode]').forEach(
  (b) =>
    (b.onclick = () => {
      state.mode = +b.dataset.mode
      persist('mode', state.mode)
      all('[data-mode]').forEach((m) => m.setAttribute('aria-pressed', String(b === m)))
      globe.refresh()
    }),
)
for (const id of ['toggleLayers', 'toggleStyles', 'toggleMap'])
  $(id).onclick = () => {
    const b = $(id)
    b.nextElementSibling.hidden = !b.nextElementSibling.hidden
    b.setAttribute('aria-expanded', String(!b.nextElementSibling.hidden))
  }
$('plus').onclick = () => globe.zoom(1.3)
$('minus').onclick = () => globe.zoom(1 / 1.3)
$('home').onclick = $('brand').onclick = home
$('rotate').onclick = () => {
  if (state.measure) measure(false)
  state.auto = !state.auto
  state.selected = null
  currentView = 'home'
  sidebar()
  $('rotate').classList.toggle('active', state.auto)
}
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast('Fullscreen is unavailable in this browser.')
  }
}
document.onfullscreenchange = () => {
  $('full').innerHTML = ic(document.fullscreenElement ? 'Shrink' : 'Expand')
}
$('settings').onclick = () => modal('settings')
$('sources').onclick = $('signal').onclick = () => modal('sources')
$('modal').onclick = (e) => {
  if (e.target === $('modal')) $('modal').close()
}
$('mobileLayers').onclick = () => sheet('left')
$('mobileFeed').onclick = () => {
  currentView = 'feed'
  sidebar()
  sheet('right')
}
$('saved').onclick = $('mobileSaved').onclick = () => {
  currentView = currentView === 'saved' && innerWidth >= 820 ? 'home' : 'saved'
  sidebar()
  document.body.dataset.sheet = 'right'
}
sidebar()
updateStatus()
api('status')
  .then((r) => (ai = r.ai))
  .catch(() => {})
for (const k of ['quakes', 'events', 'satellites']) load(k)
setInterval(() => {
  if (!document.hidden) {
    load('quakes')
    if (state.layers.flights && !state.auto) flights()
  }
}, 180000)
setInterval(() => {
  if (!document.hidden) {
    load('events')
    load('satellites')
    if (state.layers.weather) weatherLayer()
  }
}, 15 * 60000)

let airId = 0
async function fetchAir(places) {
  const key = places.map((p) => p.lat.toFixed(2) + ',' + p.lon.toFixed(2)).join(';')
  const r = await api('air?points=' + encodeURIComponent(key))
  const points = places
    .map((p, i) => ({
      name: p.name,
      lat: p.lat,
      lon: p.lon,
      id: 'aq-' + p.name + '-' + p.lat.toFixed(3),
      type: 'air',
      ...r.value[i],
    }))
    .filter((p) => Number.isFinite(p.us_aqi))
  return { r, points }
}
async function airLayer() {
  const seq = ++airId,
    v = globe.center()
  const near = [...cities]
    .sort((a, b) => distance(v, a) - distance(v, b))
    .filter((o) => distance(v, o) > 50)
    .slice(0, 13)
  const places = [{ name: 'Map centre', lat: v.lat, lon: v.lon }, ...near]
  try {
    const { r, points } = await fetchAir(places)
    if (seq === airId) applyData('air', { ...r, partial: points.length < places.length }, points)
  } catch {
    if (seq === airId)
      applyData(
        'air',
        { ...status.air, failed: !state.data.air.length, stale: true },
        state.data.air,
      )
  }
}
function updateLegend() {
  const legend = $('legend'),
    rows = []
  if (pages)
    for (const key of ['flights', 'buoys']) {
      const row = status[key]
      if (state.layers[key] && row?.snapshot)
        rows.push(`<div>${catalog[key][0]} · Snapshot ${snapshotDate(row.at)}</div>`)
    }
  if (state.layers.aurora) {
    const p = state.data.aurora[0]
    rows.push(
      `<div class="ovalScale"><span>Aurora ${p ? clock(p.time) + ' UTC' : status.aurora?.failed ? 'unavailable' : '…'}</span><i></i><span>High</span><button data-pole="1">North</button><button data-pole="-1">South</button></div>`,
    )
  }
  if (state.layers.air) rows.push('<div>US AQI <em class="aqscale"></em> 0 – 200+</div>')
  if (state.layers.buoys) rows.push('<div><b>⊜</b> Marine station</div>')
  if (state.layers.airports) rows.push('<div><b>◇</b> Airport</div>')
  if (state.layers.plates) rows.push('<div><b class="fault">━</b> Plate boundary</div>')
  legend.innerHTML = rows.join('')
  legend.hidden = !rows.length
  all('[data-pole]').forEach((b) => (b.onclick = () => showPole(Number(b.dataset.pole))))
}
async function showPole(pole = 1) {
  if (state.measure) measure(false)
  if (!state.layers.aurora) {
    state.layers.aurora = true
    persist('layers', state.layers)
    document.querySelector('[data-layer="aurora"]').setAttribute('aria-checked', 'true')
  }
  closeMobile()
  currentView = 'home'
  state.selected = null
  state.auto = false
  $('rotate').classList.remove('active')
  sidebar()
  updateLegend()
  globe.fly(pole * 78, pole > 0 ? -45 : 135, 1.15)
  if (!status.aurora?.at || status.aurora.stale) await load('aurora')
  updateStatus()
  globe.refresh()
  return state.data.aurora[0]
}
async function loadSpace() {
  try {
    const r = await api('kp')
    if (!r.value.length) throw Error()
    if (Date.now() - r.value.at(-1)[0] > 1800000) r.stale = true
    status.kp = r
  } catch {
    status.kp = status.kp?.value ? { ...status.kp, stale: true } : { failed: true }
  }
  drawSpace()
}
function drawSpace() {
  $('spacePanel').innerHTML = spacePanel(status.kp, ic, clock)
  if ($('showAurora')) $('showAurora').onclick = () => showPole()
  if ($('retrySpace')) $('retrySpace').onclick = loadSpace
}
function refreshExtras() {
  const tasks = [loadSpace()]
  if (state.layers.air) tasks.push(airLayer())
  for (const k of ['buoys', 'aurora']) if (state.layers[k]) tasks.push(load(k))
  return Promise.allSettled(tasks)
}
async function refreshAll() {
  flightKey = ''
  const tasks = [refreshExtras(), load('quakes'), load('events'), load('satellites')]
  if (state.layers.flights) tasks.push(flights())
  if (state.layers.weather) tasks.push(weatherLayer())
  for (const k of ['airports', 'plates']) if (!status[k]?.local) tasks.push(load(k))
  await Promise.allSettled(tasks)
  updateStatus()
}
function focusMode() {
  const active = document.body.classList.toggle('focus-mode')
  $('focus').classList.toggle('active', active)
  $('focus').setAttribute('aria-pressed', String(active))
  closeMobile()
}
$('focus').onclick = focusMode
document.addEventListener('keydown', (e) => {
  if (
    !$('modal').open &&
    e.target.tagName !== 'INPUT' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    e.key.toLowerCase() === 'f'
  )
    focusMode()
})
$('mobileSpace').onclick = () => {
  currentView = 'home'
  sidebar()
  sheet('space')
}
addEventListener('offline', updateStatus)
addEventListener('online', refreshAll)
drawSpace()
loadSpace()
updateLegend()
for (const k of ['airports', 'plates']) load(k)
for (const k of ['buoys', 'aurora']) if (state.layers[k]) load(k)
setInterval(() => {
  if (!document.hidden) {
    loadSpace()
    if (state.layers.aurora) load('aurora')
  }
}, 360000)
setInterval(() => {
  if (!document.hidden) {
    if (state.layers.air) airLayer()
    if (state.layers.buoys) load('buoys')
  }
}, 900000)
