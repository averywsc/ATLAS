export const newSources = {
  airports: [
    'OurAirports',
    'https://ourairports.com/data/',
    'Large airports with scheduled service and an IATA code. Search by code, city or name.',
  ],
  plates: [
    'PB2002',
    'https://github.com/fraxen/tectonicplates',
    'Peter Bird’s tectonic plate boundaries. These reference lines show the plate model, not individual faults.',
  ],
  buoys: [
    'NOAA NDBC',
    'https://www.ndbc.noaa.gov/',
    'Recent marine observations from stations reporting wave height or water temperature. Coverage varies by region.',
  ],
  aurora: [
    'NOAA OVATION',
    'https://www.swpc.noaa.gov/products/aurora-30-minute-forecast',
    'Aurora forecast strength on a one-degree grid. Local visibility also depends on darkness and cloud cover.',
  ],
  air: [
    'CAMS via Open-Meteo',
    'https://open-meteo.com/en/docs/air-quality-api',
    'Modelled US AQI and pollutant concentrations for the map centre and nearby cities. Provided by Copernicus CAMS via Open-Meteo.',
  ],
  kp: [
    'NOAA SWPC',
    'https://www.swpc.noaa.gov/products/planetary-k-index',
    'Estimated planetary Kp measures geomagnetic activity on a scale from 0 to 9. Chart bars show five-minute peaks.',
  ],
}
export function auroraGrid(value) {
  const grid = Uint8Array.from(atob(value.grid), (c) => c.charCodeAt(0))
  if (grid.length !== 360 * 181 || !isFinite(value.time)) throw Error('Invalid forecast')
  return [{ grid, time: value.time }]
}
export function strength(oval, o) {
  const x = (Math.round(o.lon) + 540) % 360,
    y = Math.round(o.lat) + 90
  return oval.grid[360 * y + x]
}
export function spacePanel(r, ic, clock) {
  const data = r?.value || [],
    t = data.at(-1)
  if (!t)
    return `<div class="panelTitle">${ic('Orbit')}Space weather</div><button id="retrySpace">${r?.failed ? 'Feed unavailable · Retry' : 'Checking NOAA…'}</button>`
  const level = t[1],
    max = Math.max(...data.map((p) => p[1])),
    stale = r.stale || Date.now() - t[0] > 1800000
  const bins = Array.from({ length: 72 }, (_, i) => {
    const end = t[0] - (71 - i) * 300000,
      values = data.filter((p) => p[0] <= end && p[0] > end - 300000)
    return { time: end, v: values.length ? Math.max(...values.map((p) => p[1])) : null }
  })
  const bars = bins
    .map(({ v, time }, i) =>
      v == null
        ? ''
        : `<rect x="${i * 4}" y="${40 - (v * 35) / Math.max(3, max)}" width="2.65" height="${2 + (v * 35) / Math.max(3, max)}" rx="0.65" fill="${v >= 5 ? '#ffb067' : 'url(#solar)'}"><title>${clock(time)} UTC · Kp ${v}</title></rect>`,
    )
    .join('')
  return `<div class="panelTitle">${ic('Orbit')}Space weather <small>${stale ? 'Cached' : clock(t[0]) + ' UTC'}</small></div>
 <div class="kp"><span>Geomagnetic activity</span><b>Kp ${Number(level.toFixed(2))}</b></div>
 <svg id="bars" viewBox="0 0 288 44" preserveAspectRatio="none" role="img" aria-label="Six hour Kp index. Peak ${max}, latest ${level}."><defs><linearGradient id="solar" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#8edeff"/><stop offset="1" stop-color="#328bff" stop-opacity=".27"/></linearGradient></defs>${bars}</svg>
 <div class="axis"><span>−6h</span><span>−3h</span><span>${stale ? 'Latest' : 'Now'}</span></div>
 <button id="showAurora">${ic('Waves', 16)}Explore aurora ${ic('ArrowRight', 15)}</button>`
}
export const formatValue = (x, suffix) => (Number.isFinite(x) ? x + suffix : '—')
export function extraFacts(o, stat, html, link, clock) {
  if (o.type === 'airports')
    return `<div class="facts">${stat('IATA', o.code)}${stat('Airport ID', o.ident)}${stat('Country', o.country)}${stat('Elevation', o.elevation ? o.elevation + ' ft' : '—')}</div>${link('https://ourairports.com/airports/' + encodeURIComponent(o.ident) + '/', 'OurAirports')}`
  if (o.type === 'buoys')
    return `<div class="facts">${stat('Water', formatValue(o.water, '°C'))}${stat('Waves', formatValue(o.waves, ' m'))}${stat('Wind', formatValue(o.wind, ' m/s'))}${stat('Pressure', formatValue(o.pressure, ' hPa'))}</div><small>${new Date(o.time).toISOString().slice(0, 16).replace('T', ' ')} UTC</small><br>${link('https://www.ndbc.noaa.gov/station_page.php?station=' + encodeURIComponent(o.code.toLowerCase()), 'NOAA station')}`
  if (o.type === 'air')
    return `<div class="facts">${[
      ['PM2.5', 'pm2_5'],
      ['PM10', 'pm10'],
      ['Ozone', 'ozone'],
      ['Nitrogen dioxide', 'nitrogen_dioxide'],
    ]
      .map(([n, k]) => stat(n, formatValue(o[k], ' µg/m³')))
      .join('')}</div><small>CAMS via Open-Meteo · ${clock(o.time)} UTC</small>`
}
