import { feature } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'

// Equirectangular navigator. Build the coastline once from the bundled land polygons.
export function attachNavigator(button, move) {
  const land = feature(world, world.objects.land).features
  const outline = land
    .flatMap((f) =>
      f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat(),
    )
    .map(
      (ring) =>
        'M' +
        ring.map(([lon, lat]) => (180 + lon).toFixed(1) + ' ' + (90 - lat).toFixed(1)).join('L') +
        'Z',
    )
    .join('')
  button.innerHTML = `<svg viewBox="0 0 360 180" preserveAspectRatio="none" aria-hidden="true">
 <path d="${outline}" fill="#264c72" fill-rule="evenodd"/>
 <path d="M60 0v180M120 0v180M180 0v180M240 0v180M300 0v180M0 45h360M0 90h360M0 135h360" stroke="#9dbbce" stroke-opacity=".25" stroke-width="1"/>
 <g id="locator" stroke="#56d7ff" stroke-width="1.3" fill="none"><path d="M-360 0H-10M10 0H360M0 -180V-10M0 10V180"/><path stroke-width="2.5" d="M-10 -5v-5h5M5 -10h5v5M10 5v5h-5M-5 10h-5v-5"/><path d="M-4 0H4M0 -4V4" stroke="white" stroke-width="2"/></g>
 </svg>`
  const cursor = button.querySelector('#locator')
  let lat = 37,
    lon = 20
  const jump = (e) => {
    const rect = button.querySelector('svg').getBoundingClientRect()
    move(
      Math.max(-90, Math.min(90, 90 - (180 * (e.clientY - rect.top)) / rect.height)),
      Math.max(-180, Math.min(180, (360 * (e.clientX - rect.left)) / rect.width - 180)),
    )
  }
  button.onpointerdown = (e) => {
    if (e.button !== 0) return
    button.setPointerCapture(e.pointerId)
    jump(e)
  }
  button.onpointermove = (e) => {
    if (button.hasPointerCapture(e.pointerId)) jump(e)
  }
  button.onclick = (e) => {
    if (!e.detail && !e.pointerType) move(0, 0)
  }
  button.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    move(
      lat + (e.key === 'ArrowUp' ? 10 : e.key === 'ArrowDown' ? -10 : 0),
      lon + (e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0),
    )
  }
  return (v) => {
    lat = v.lat
    lon = v.lon
    cursor.setAttribute('transform', 'translate(' + (lon + 180) + ' ' + (90 - lat) + ')')
  }
}

const rad = Math.PI / 180
export function measureArc(a, b) {
  const phi = a.lat * rad,
    theta = b.lat * rad,
    d = (b.lon - a.lon) * rad
  const east = Math.sin(d) * Math.cos(theta)
  const north = Math.cos(phi) * Math.sin(theta) - Math.sin(phi) * Math.cos(theta) * Math.cos(d)
  const cross = Math.hypot(east, north)
  const angle = Math.atan2(
    cross,
    Math.sin(phi) * Math.sin(theta) + Math.cos(phi) * Math.cos(theta) * Math.cos(d),
  )
  const bearing = Math.atan2(east, north)
  // Step around the great circle using the initial heading.
  const path = Array.from({ length: 181 }, (_, i) => {
    const x = (angle * i) / 180
    const lat = Math.asin(
      Math.max(
        -1,
        Math.min(1, Math.sin(phi) * Math.cos(x) + Math.cos(phi) * Math.sin(x) * Math.cos(bearing)),
      ),
    )
    const lon =
      a.lon +
      Math.atan2(
        Math.sin(bearing) * Math.sin(x) * Math.cos(phi),
        Math.cos(x) - Math.sin(phi) * Math.sin(lat),
      ) /
        rad
    return { lat: lat / rad, lon }
  })
  return {
    path,
    km: angle * 6371.0088,
    heading: cross < 1e-10 ? null : (Math.round(bearing / rad) + 360) % 360,
  }
}
