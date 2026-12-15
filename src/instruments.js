// Bearings clockwise from local north for an orthographic view.
export function compass(ctx, cx, cy, r, w, h) {
  const mobile = w < 820
  if (r > Math.min(h * 0.46, w * 0.47) || r < 50) return
  const R = r + (mobile ? 9 : 16),
    rad = Math.PI / 180
  ctx.save()
  ctx.translate(cx, cy)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const arc = (radius, a, b, col, weight = 1) => {
    ctx.beginPath()
    ctx.arc(0, 0, radius, (a - 90) * rad, (b - 90) * rad)
    ctx.strokeStyle = col
    ctx.lineWidth = weight
    ctx.stroke()
  }
  arc(R - 4, 0, 360, '#88a2b277')
  for (let i = 0; i < 360; i += mobile ? 3 : 1) {
    ctx.save()
    ctx.rotate(i * rad)
    const major = i % 30 === 0,
      mid = i % 5 === 0
    ctx.fillStyle = major ? '#fff' : mid ? '#b0c4cebb' : '#7899a566'
    const size = major ? 10 : mid ? 6 : 3
    ctx.fillRect(major ? -1 : -0.5, -R - size, major ? 2 : 1, size)
    ctx.restore()
    if (major && (!mobile || i % 90 === 0)) {
      const cardinal = ['N', 'E', 'S', 'W'][i / 90]
      const x = (R + (mobile ? 12 : 23)) * Math.sin(i * rad),
        y = -(R + (mobile ? 12 : 23)) * Math.cos(i * rad)
      if (
        y + cy < (mobile ? 118 : h < 895 ? 66 : 73) ||
        y + cy > h - (mobile ? 152 : h < 895 ? 71 : 83)
      )
        continue
      ctx.font = cardinal ? 'bold 12px "IBM Plex Mono"' : '10px "IBM Plex Mono"'
      ctx.fillStyle = cardinal ? '#83cfff' : '#a2b3bd'
      ctx.fillText(cardinal || String(i).padStart(3, '0') + '°', x, y)
    }
  }
  for (const a of [0, 90, 180, 270]) {
    arc(R - 7, a - 8, a + 8, '#ccdce59c', 1.5)
    arc(R - 7, a - 1, a + 1, '#5cb5ff', 3)
    if (mobile) continue
    for (const side of [-1, 1]) {
      arc(R + 15, a + side * 45 - 10, a + side * 45 + 10, '#8195a266')
      arc(R + 15, a + side * 45 - 2, a + side * 45 + 2, '#cedde9bc', 2)
    }
  }
  ctx.restore()
}
export const aqiColor = (n) =>
  n <= 50
    ? '#64f2b2'
    : n <= 100
      ? '#ffdd70'
      : n <= 150
        ? '#ffa250'
        : n <= 200
          ? '#ff776c'
          : '#ea92ff'
export function paintObservations({
  ctx,
  state,
  project,
  visible,
  clear,
  mark,
  selected,
  circle,
  zoom,
}) {
  // Draw measurements first. Each tag reserves a hit target for pointer and touch.
  if (state.layers.air)
    for (const o of state.data.air) {
      const p = project(o.lat, o.lon)
      if (!visible(p) || p.z < 0.12 || !clear(p, 39)) continue
      const col = aqiColor(o.us_aqi)
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.beginPath()
      ctx.roundRect(-16, -10, 32, 20, 5)
      ctx.fillStyle = '#041119ef'
      ctx.fill()
      ctx.strokeStyle = col
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.font = '600 11px "Inter Variable"'
      ctx.textAlign = 'center'
      ctx.fillStyle = col
      ctx.fillText(o.us_aqi, 0, 4)
      ctx.restore()
      mark(p, o, 16)
    }
  for (const key of ['buoys', 'airports']) {
    if (!state.layers[key]) continue
    for (const o of state.data[key]) {
      const p = project(o.lat, o.lon)
      if (
        !visible(p) ||
        p.z < 0.1 ||
        (!clear(p, Math.max(23, (state.layers.flights ? 54 : 36) / zoom)) && o !== selected)
      )
        continue
      ctx.save()
      ctx.translate(p.x, p.y)
      if (key === 'airports') {
        ctx.rotate(Math.PI / 4)
        ctx.fillStyle = '#0b2635'
        ctx.strokeStyle = '#a3e9ff'
        ctx.lineWidth = 1.6
        ctx.fillRect(-4, -4, 8, 8)
        ctx.strokeRect(-4, -4, 8, 8)
        circle(0, 0, 1.2, '#ebf9ff')
      } else {
        circle(0, 0, 4, '#062233')
        circle(0, 0, 4, '#5dfad7', 1.7)
        ctx.fillStyle = '#5dfad7'
        ctx.fillRect(-6, 6, 12, 1.6)
      }
      ctx.restore()
      mark(p, o, 12)
    }
  }
}
