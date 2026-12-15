// Estimate a short segment along the reported ground track. ADS-B speeds are in knots.
export function flightPosition(o, now = Date.now()) {
  if (o.snapshot) return o
  const elapsed = Math.max(0, Math.min(90, (now - o.time) / 1000))
  return along(o, (o.speed * elapsed) / 216000)
}
function along(o, degrees) {
  const r = Math.PI / 180,
    heading = o.heading * r,
    lat = o.lat * r,
    arc = degrees * r
  const y = Math.sin(lat) * Math.cos(arc) + Math.cos(lat) * Math.sin(arc) * Math.cos(heading)
  const offset = Math.atan2(
    Math.sin(heading) * Math.sin(arc) * Math.cos(lat),
    Math.cos(arc) - Math.sin(lat) * y,
  )
  return {
    lat: Math.asin(Math.min(1, Math.max(-1, y))) / r,
    lon: ((o.lon + offset / r + 540) % 360) - 180,
  }
}
const jet = new Path2D(
  'M0 -12 Q1.7 -12 1.9 -8 L2 -3 L11 3 L11 5 L1.7 2.5 L1.3 7 L4.5 9.5 L4.5 11 L0 10 L-4.5 11 L-4.5 9.5 L-1.3 7 L-1.7 2.5 L-11 5 L-11 3 L-2 -3 L-1.9 -8 Q-1.7 -12 0 -12Z',
)
export function paintTraffic({
  ctx,
  state,
  now,
  project,
  visible,
  clear,
  mark,
  hits,
  w,
  h,
  zoom,
  over,
}) {
  const selected = state.selected?.type === 'flights' ? state.selected : null
  const traffic = selected
    ? [selected, ...state.data.flights.filter((o) => o.id !== selected.id)]
    : state.data.flights
  const planes = []
  const panels = ['left', 'right'].map((id) => document.getElementById(id).getBoundingClientRect())
  const covered = (x, y, margin) =>
    panels.some(
      (box) =>
        box.width > 0 &&
        y > box.top - 10 &&
        y < box.bottom + 10 &&
        x + margin > box.left - 5 &&
        x - margin < box.right + 5,
    )

  ctx.save()
  for (const o of traffic) {
    const active = o === selected
    const point = flightPosition(o, now),
      p = project(point.lat, point.lon, 0.002)
    if (
      !visible(p) ||
      p.z < 0.1 ||
      (!active && (covered(p.x, p.y, 8) || !clear(p, zoom > 2 ? 32 : 30)))
    )
      continue
    const next = along({ ...point, heading: o.heading }, 0.3),
      q = project(next.lat, next.lon, 0.002)
    if (!q) continue
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(Math.atan2(q.x - p.x, p.y - q.y))
    const size = active ? 1.45 : w < 820 ? 0.78 : zoom >= 2 ? 0.9 : 0.87
    ctx.scale(size, size)
    const line = ctx.createLinearGradient(0, 8, 0, active ? 96 : 34)
    line.addColorStop(0, active ? '#ffdc88' : '#8deaff')
    line.addColorStop(1, '#56baff00')
    ctx.fillStyle = line
    ctx.fillRect(-1, 9, 2, active ? 88 : 26)
    ctx.strokeStyle = '#02172e'
    ctx.lineWidth = 2.4
    ctx.stroke(jet)
    ctx.fillStyle = active ? '#ffda7f' : '#83edff'
    ctx.fill(jet)
    ctx.restore()
    mark(p, o, active ? 19 : 13)
    planes.push({ p, o, active })
  }
  // Put callsigns in free space around the aircraft. Reserve the text for hit testing too.
  const max = w < 820 ? (zoom < 1.5 ? 2 : 4) : zoom < 1.5 ? 5 : zoom < 3 ? 9 : 16
  ctx.font = '11px "IBM Plex Mono",monospace'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const labels = []
  const hovered = over?.type === 'flights' && planes.find((v) => v.o.id === over.id)
  if (hovered && !hovered.active)
    planes.splice(selected ? 1 : 0, 0, ...planes.splice(planes.indexOf(hovered), 1))
  for (const { p, o, active } of planes) {
    if (labels.length >= max) break
    const priority = active || o.id === over?.id
    if (
      !priority &&
      labels.some((l) => Math.hypot(l.p.x - p.x, l.p.y - p.y) < (zoom > 2 ? 60 : 84))
    )
      continue
    const label = active ? o.name + '  ' + Math.round(o.alt).toLocaleString('en') + ' ft' : o.name
    const half = Math.ceil(ctx.measureText(label).width / 2) + 6
    for (const [sx, sy] of [
      [1, -1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const x = p.x + sx * (half + 12),
        y = p.y + sy * (active ? 34 : 23)
      if (x - half < 6 || x + half > w - 6 || y < 85 || y > h - 90 || covered(x, y, half)) continue
      if (!priority && hits.some((t) => Math.abs(t.x - x) < half + 11 && Math.abs(t.y - y) < 22))
        continue
      ctx.strokeStyle = active ? '#ffda7f' : '#64c5f8'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(p.x + sx * 6, p.y + sy * 8)
      ctx.lineTo(x - sx * half, y)
      ctx.stroke()
      ctx.fillStyle = active ? '#ffda7f' : '#051933ef'
      ctx.fillRect(x - half, y - 10, half * 2, 20)
      ctx.strokeRect(x - half, y - 10, half * 2, 20)
      ctx.fillStyle = active ? '#071121' : '#d3f6ff'
      ctx.fillText(label, x, y + 0.5)
      labels.push({ p })
      for (let off = 10 - half; off <= half; off += 14) mark({ x: x + off, y }, o, 13)
      break
    }
  }
  ctx.restore()
}
