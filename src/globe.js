import { paintTraffic } from './traffic.js'
import * as T from 'three'
import { softwareEarth } from './software.js'
import { compass, paintObservations } from './instruments.js'
import { mesh } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'
import { json2satrec, propagate, gstime, eciToGeodetic } from 'satellite.js'

const rad = Math.PI / 180,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const wrap = (x) => ((((x + 540) % 360) + 360) % 360) - 180
const el = (id) => document.getElementById(id)
export const cities = [
  ['London', 51.507, -0.128, 'United Kingdom'],
  ['Paris', 48.8566, 2.352, 'France'],
  ['Istanbul', 41.01, 28.978, 'Türkiye'],
  ['Cairo', 30.044, 31.236, 'Egypt'],
  ['Madrid', 40.42, -3.704, 'Spain'],
  ['Rome', 41.9, 12.5, 'Italy'],
  ['Berlin', 52.52, 13.4, 'Germany'],
  ['Moscow', 55.75, 37.62, 'Russia'],
  ['Oslo', 59.91, 10.75, 'Norway'],
  ['Dubai', 25.2, 55.27, 'United Arab Emirates'],
  ['Lisbon', 38.72, -9.14, 'Portugal'],
  ['Riyadh', 24.7, 46.68, 'Saudi Arabia'],
  ['Lagos', 6.52, 3.38, 'Nigeria'],
  ['Nairobi', -1.29, 36.82, 'Kenya'],
  ['Cape Town', -33.92, 18.42, 'South Africa'],
  ['Reykjavík', 64.15, -21.94, 'Iceland'],
  ['Dakar', 14.72, -17.46, 'Senegal'],
  ['Casablanca', 33.57, -7.59, 'Morocco'],
  ['Kyiv', 50.45, 30.52, 'Ukraine'],
  ['Athens', 37.98, 23.73, 'Greece'],
  ['New York', 40.71, -74, 'United States'],
  ['Los Angeles', 34.05, -118.24, 'United States'],
  ['San Francisco', 37.77, -122.42, 'United States'],
  ['Mexico City', 19.43, -99.13, 'Mexico'],
  ['Chicago', 41.88, -87.63, 'United States'],
  ['Toronto', 43.65, -79.38, 'Canada'],
  ['Miami', 25.76, -80.19, 'United States'],
  ['Vancouver', 49.28, -123.12, 'Canada'],
  ['Anchorage', 61.22, -149.9, 'United States'],
  ['Buenos Aires', -34.6, -58.38, 'Argentina'],
  ['Bogotá', 4.71, -74.07, 'Colombia'],
  ['Lima', -12.05, -77.04, 'Peru'],
  ['São Paulo', -23.55, -46.63, 'Brazil'],
  ['Santiago', -33.45, -70.67, 'Chile'],
  ['Tokyo', 35.68, 139.69, 'Japan'],
  ['Beijing', 39.9, 116.4, 'China'],
  ['Seoul', 37.57, 126.98, 'South Korea'],
  ['Shanghai', 31.23, 121.47, 'China'],
  ['Singapore', 1.29, 103.85, 'Singapore'],
  ['Bangkok', 13.76, 100.5, 'Thailand'],
  ['New Delhi', 28.61, 77.21, 'India'],
  ['Mumbai', 19.08, 72.88, 'India'],
  ['Jakarta', -6.21, 106.85, 'Indonesia'],
  ['Manila', 14.6, 120.98, 'Philippines'],
  ['Taipei', 25.03, 121.57, 'Taiwan'],
  ['Auckland', -36.85, 174.76, 'New Zealand'],
  ['Wellington', -41.29, 174.78, 'New Zealand'],
  ['Sydney', -33.87, 151.21, 'Australia'],
  ['Melbourne', -37.81, 144.96, 'Australia'],
  ['Perth', -31.95, 115.86, 'Australia'],
  ['Honolulu', 21.31, -157.86, 'United States'],
  ['Dhaka', 23.81, 90.41, 'Bangladesh'],
  ['Tehran', 35.69, 51.39, 'Iran'],
  ['Addis Ababa', 9.03, 38.74, 'Ethiopia'],
  ['Kinshasa', -4.32, 15.31, 'DR Congo'],
  ['Johannesburg', -26.2, 28.05, 'South Africa'],
  ['Helsinki', 60.17, 24.94, 'Finland'],
  ['Vienna', 48.21, 16.37, 'Austria'],
  ['Amsterdam', 52.37, 4.9, 'Netherlands'],
  ['Karachi', 24.86, 67.01, 'Pakistan'],
  ['Hong Kong', 22.32, 114.17, 'China'],
  ['Brisbane', -27.47, 153.03, 'Australia'],
].map(([name, lat, lon, country]) => ({ name, lat, lon, country, type: 'place', id: name }))
const fragmentShader = `
varying vec2 p;
uniform vec2 axis;
uniform sampler2D dayTex, nightTex, clouds;
uniform int mode;
uniform sampler2D oval;
uniform bool showOval;
uniform float resolution;
void main(){
 float r=length(p);
 float f=1.-r;
 vec3 sun=normalize(vec3(-.9,.44,-.15));
 if(f<0.){
   float light=.36+.64*max(0.,dot(normalize(p),sun.xy));
   float glow=exp(18.*f)*.36+exp(95.*f)*.51+exp(6.*f)*.12;
   gl_FragColor=vec4(.17,.53,1.,light*glow*.82);return;
 }
 float z=sqrt(max(0.,1.-r*r));
 vec3 n=vec3(p,z);
 float s=sin(axis.x),c=cos(axis.x);
 float y=p.y*c+z*s;
 vec2 uv=vec2(fract(.5+(axis.y+atan(p.x,z*c-p.y*s))/6.2831853),.5+asin(clamp(y,-1.,1.))/3.14159265);
 vec3 day=texture2D(dayTex,uv).rgb;
 vec3 night=texture2D(nightTex,uv).rgb;
 float cloudsV=texture2D(clouds,uv).a;
 float land=smoothstep(-.09,.03,day.g*.65+day.r*.35-day.b);
 float light=dot(n,sun);
 float haze=texture2D(nightTex,uv,2.8).r;
 float surf=dot(day,vec3(.32,.55,.13));
 float luma=dot(night,vec3(.4,.4,.2));
 float lamps=smoothstep(.035,.44,night.r-night.b*.65)*smoothstep(.09,.53,luma);
 float dusk=smoothstep(-.52,.84,light);
 vec3 sea=vec3(.012,.048,.105)+vec3(.01,.06,.14)*dusk+day*vec3(.07,.23,.35);
 vec3 earth=vec3(.012,.036,.073)+day*vec3(.16,.23,.29)+surf*vec3(.025,.1,.17);
 vec3 dark=mix(sea,earth,land)*(.80+.52*dusk);
 dark+=night*vec3(.14,.14,.15);
 vec3 daytime=day*vec3(.9,1.,1.06)+vec3(.0,.028,.05);
 vec3 color=dark;
 if(mode==0){
   color=mix(dark,daytime,smoothstep(-.22,.92,light)*.98);
   color+=cloudsV*vec3(.65,.74,.9)*(.1+1.08*dusk*dusk);
 }else if(mode==1){
   color=dark*.81+cloudsV*vec3(.07,.12,.20)*dusk;
 }else{
   color=mix(sea*1.5,vec3(.12,.23,.22)+day*vec3(.84,.78,.68),land)*(.70+.46*z);
 }
 color+=(vec3(1.22,.76,.29)*lamps+vec3(.26,.115,.024)*smoothstep(.14,.51,haze))*(mode==0?1.-smoothstep(-.03,.69,light):mode==1?1.15:0.);
 float rim=1.-z;
 float facing=.32+.68*smoothstep(-.88,.94,light);
 color=mix(color,vec3(.024,.31,.68),pow(rim,2.6)*facing*.78);
 color+=vec3(.16,.61,1.)*pow(rim,5.)*facing+vec3(.53,.93,1.)*pow(rim,20.)*(.52+.48*facing);
 // Bias the surface towards cold silver, preserving warm night lights.
 if(mode!=2) {
   float value=dot(color, vec3(.27,.60,.13));
   vec3 silver=vec3(.56,.96,1.48)*value;
   color=mix(color,silver,mode==0?.51:.68)*1.1;
   color+=vec3(.32,.065,0.)*lamps*(1.-dusk);
   color+=vec3(.45,.59,.61)*pow(rim,8.);
 }
 if(showOval){
   float v=texture2D(oval,vec2(uv.x+.5/360.,(uv.y*180.+.5)/181.)).r*2.55;
   color=mix(color, mix(vec3(.05,.94,.69),vec3(.98,.96,.31),smoothstep(.2,.84,v)),smoothstep(.008,.4,v)*.78);
 }
 gl_FragColor=vec4(color,smoothstep(.0,1./resolution,f));
}`
export function satPosition(o, t) {
  const time = new Date(t),
    v = propagate(o.rec, time)
  if (!v?.position) return null
  const p = eciToGeodetic(v.position, gstime(time))
  return {
    lat: p.latitude / rad,
    lon: p.longitude / rad,
    alt: p.height,
    speed: Math.hypot(...Object.values(v.velocity)),
  }
}
export function makeSat(r) {
  const rec = json2satrec(r),
    name = r.OBJECT_NAME.replace('ISS (ZARYA)', 'ISS')
      .replace('HST', 'Hubble')
      .replace('CSS (TIANHE)', 'Tiangong')
  return {
    rec,
    name,
    type: 'satellites',
    id: String(r.NORAD_CAT_ID),
    epoch: r.EPOCH,
    period: 86400000 / r.MEAN_MOTION,
  }
}
const countries = mesh(world, world.objects.countries, (a, b) => a !== b).coordinates
const PI = Math.PI
export function createGlobe(state, choose, moved) {
  const canvas = el('earth'),
    overlay = el('overlay'),
    ctx = overlay.getContext('2d')
  let w,
    h,
    cx,
    cy,
    base,
    radius,
    d,
    c,
    s,
    frame = 0,
    last = 0,
    lastDraw = 0,
    lastSat = 0,
    dirty = true
  let view = { lat: 37, lon: 20, zoom: 1 },
    target = { ...view },
    hits = [],
    over = null,
    drag = null,
    dist0 = 0,
    zoom0 = 1
  const pointers = new Map()
  let renderer, paintSoftware
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
  } catch {
    paintSoftware = softwareEarth(canvas)
    canvas.dataset.render = 'software'
  }
  const oval = new T.DataTexture(new Uint8Array(360 * 181), 360, 181, T.RedFormat)
  oval.minFilter = oval.magFilter = T.LinearFilter
  oval.wrapS = T.RepeatWrapping
  oval.needsUpdate = true
  const uniforms = {
    oval: { value: oval },
    showOval: { value: false },
    axis: { value: new T.Vector2() },
    dayTex: { value: null },
    nightTex: { value: null },
    clouds: { value: null },
    mode: { value: 0 },
    resolution: { value: 500 },
  }
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.z = 2
  const plane = new T.Mesh(
    new T.PlaneGeometry(2.8, 2.8),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      fragmentShader,
      vertexShader:
        'varying vec2 p;void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    }),
  )
  scene.add(plane)
  const loader = new T.TextureLoader()
  for (const [key, file] of [
    ['dayTex', 'day.jpg'],
    ['nightTex', 'night.jpg'],
    ['clouds', 'clouds.png'],
  ]) {
    const tex = loader.load(import.meta.env.BASE_URL + 'earth/' + file, () => {
      dirty = true
    })
    tex.wrapS = T.RepeatWrapping
    tex.anisotropy = 2
    uniforms[key].value = tex
  }
  function resize() {
    w = innerWidth
    h = innerHeight
    cx = w / 2
    cy = h * 0.5 - 5
    const panel = el('right').offsetWidth || Math.min(324, Math.max(213, w * 0.207))
    const edge = parseFloat(getComputedStyle(el('right')).right) || 16
    base = Math.min(Math.max(90, (h - 152) * 0.438), Math.max(125, w * 0.5 - panel - edge - 51))
    if (w < 820) {
      base = Math.min(w * 0.434, w / 2 - 30, h * 0.344)
      cy = h * 0.488
    }
    d = Math.min(devicePixelRatio, 2)
    renderer?.setPixelRatio(Math.min(d, 1.55))
    renderer?.setSize(w, h, false)
    overlay.width = w * d
    overlay.height = h * d
    ctx.setTransform(d, 0, 0, d, 0, 0)
    dirty = true
  }
  function project(lat, lon, alt = 0) {
    const l = (lon - view.lon) * rad,
      a = lat * rad,
      cl = Math.cos(a),
      x = cl * Math.sin(l),
      y = Math.sin(a),
      z = cl * Math.cos(l)
    const k = radius * (1 + alt),
      depth = z * c + y * s,
      u = cx + k * x,
      v = cy - k * (y * c - z * s)
    if (depth < 0 && (!alt || Math.hypot(u - cx, v - cy) < radius)) return null
    return { x: u, y: v, z: depth }
  }
  function unproject(x, y) {
    let u = (x - cx) / radius,
      v = (cy - y) / radius
    if (u * u + v * v > 1) return
    const z = Math.sqrt(Math.max(0, 1 - u * u - v * v))
    return {
      lon: wrap(view.lon + Math.atan2(u, z * c - v * s) / rad),
      lat: Math.asin(clamp(v * c + z * s, -1, 1)) / rad,
    }
  }
  const circle = (x, y, r, color, line = 0) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * PI)
    if (line) {
      ctx.strokeStyle = color
      ctx.lineWidth = line
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  function track(path, color, width = 1) {
    let prev
    ctx.beginPath()
    for (const pos of path) {
      if (!pos) {
        prev = null
        continue
      }
      if (prev && Math.hypot(pos.x - prev.x, pos.y - prev.y) < radius * 0.35)
        ctx.lineTo(pos.x, pos.y)
      else ctx.moveTo(pos.x, pos.y)
      prev = pos
    }
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function drawBase() {
    camera.left = -cx / radius
    camera.right = (w - cx) / radius
    camera.top = cy / radius
    camera.bottom = -(h - cy) / radius
    camera.updateProjectionMatrix()
    uniforms.axis.value.set(view.lat * rad, view.lon * rad)
    uniforms.mode.value = state.mode
    const grid = state.data.aurora[0]?.grid
    uniforms.showOval.value = !!(!state.flightFocus && state.layers.aurora && grid)
    if (grid && grid !== oval.image.data) {
      oval.image.data = grid
      oval.needsUpdate = true
    }
    uniforms.resolution.value = radius
    if (paintSoftware) paintSoftware({ w, h, cx, cy, radius, uniforms })
    else renderer.render(scene, camera)
  }
  function draw(now) {
    ctx.clearRect(0, 0, w, h)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    hits = []
    if (state.compass) compass(ctx, cx, cy, radius, w, h, view.lon)
    if (!state.flightFocus && state.layers.plates) {
      for (const path of state.data.plates)
        track(
          path.map(([lon, lat]) => project(lat, lon)),
          '#ff916de0',
          1.65,
        )
    }
    if (state.borders)
      for (const path of countries)
        track(
          path.map(([lon, lat]) => project(lat, lon)),
          '#e4f4ff5e',
          0.7,
        )
    if (state.grid) {
      for (let a = -75; a <= 75; a += 15)
        track(
          Array.from({ length: 181 }, (_, i) => project(a, i * 2 - 180)),
          '#d5eafa28',
          0.6,
        )
      for (let b = -180; b < 180; b += 15)
        track(
          Array.from({ length: 91 }, (_, i) => project(i * 2 - 90, b)),
          '#d5eafa28',
          0.6,
        )
    }
    const visible = (p, g = 0) => p && p.x > -g && p.x < w + g && p.y > -g && p.y < h + g
    const clear = (p, spacing) => hits.every((h) => Math.hypot(h.x - p.x, h.y - p.y) > spacing)
    const mark = (p, o, r = 13) => hits.push({ ...p, o, r })
    const selected = state.selected
    if (!state.flightFocus && state.layers.satellites) {
      let items = state.data.satellites
      if (now - lastSat > 750 || items.some((i) => !i.path)) {
        lastSat = now
        for (let o of items) {
          const point = satPosition(o, now)
          if (!point) continue
          Object.assign(o, point)
          if (!o.path || now - o.pathTime > 45000) {
            o.pathTime = now
            o.path = Array.from({ length: 181 }, (_, i) =>
              satPosition(o, now + (o.period * (i - 90)) / 180),
            )
          }
        }
      }
      const tracks = items
        .filter((o) => o.path && o.alt > 0)
        .sort((a, b) => Number(b === selected) - Number(a === selected))
      const drawPaths = tracks
        .filter(
          (o) =>
            o === selected || ['ISS', 'Hubble', 'Tiangong', 'NOAA 19', 'METOP-B'].includes(o.name),
        )
        .slice(0, w < 700 ? 2 : 4)
      for (const o of drawPaths) {
        const line = o.path.map((p) => p && project(p.lat, p.lon, p.alt / 6371))
        track(line, o === selected ? '#6bdcff' : '#e8f1ff78', o === selected ? 1.45 : 0.95)
      }
      for (const o of tracks) {
        const p = project(o.lat, o.lon, o.alt / 6371)
        if (!visible(p) || (!clear(p, 56) && o !== selected) || p.z < -0.08) continue
        const { x, y } = p
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(-0.6)
        ctx.scale(0.92, 0.92)
        ctx.shadowColor = '#718aa5'
        ctx.shadowBlur = 9
        ctx.fillStyle = '#fef9f0'
        ctx.fillRect(-3, -3.5, 6, 7)
        ctx.fillRect(-10, -2.5, 5.5, 5)
        ctx.fillRect(4.5, -2.5, 5.5, 5)
        ctx.fillRect(-8, -0.55, 16, 1.1)
        ctx.fillRect(-0.65, -6, 1.3, 3)
        ctx.restore()
        mark(p, o)
      }
    }
    for (const type of ['events', 'quakes']) {
      if (state.flightFocus || !state.layers[type]) continue
      for (const o of state.data[type]) {
        const p = project(o.lat, o.lon)
        if (!visible(p) || p.z < 0.045 || (!clear(p, 21) && o !== selected)) continue
        // A seismic trace and a warning triangle distinguish the feeds without colour.
        ctx.save()
        ctx.translate(p.x, p.y)
        const quake = type === 'quakes'
        ctx.fillStyle = '#111416'
        ctx.strokeStyle = quake ? '#ff7750' : '#ffc06f'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        if (p.z > 0.2 || o === selected) {
          if (quake) ctx.rect(-7, -7, 14, 14)
          else {
            ctx.moveTo(0, -8)
            ctx.lineTo(8, 6)
            ctx.lineTo(-8, 6)
            ctx.closePath()
          }
          ctx.fill()
          ctx.stroke()
          ctx.beginPath()
          if (quake) {
            ctx.moveTo(-5, 0)
            ctx.lineTo(-2, 0)
            ctx.lineTo(-1, -3)
            ctx.lineTo(1, 3)
            ctx.lineTo(2, 0)
            ctx.lineTo(5, 0)
          } else {
            ctx.moveTo(0, -3)
            ctx.lineTo(0, 0)
            ctx.moveTo(0, 3)
            ctx.lineTo(0, 3.2)
          }
          ctx.stroke()
        } else {
          ctx.rotate(Math.PI / 4)
          ctx.rect(-3, -3, 6, 6)
          ctx.fill()
          ctx.stroke()
        }
        ctx.restore()
        mark(p, o)
      }
    }
    if (state.layers.flights)
      paintTraffic({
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
        zoom: view.zoom,
        over,
      })
    if (!state.flightFocus)
      paintObservations({
        ctx,
        state,
        project,
        visible,
        clear,
        mark,
        selected,
        circle,
        zoom: view.zoom,
      })
    if (!state.flightFocus && state.layers.weather) {
      for (const o of state.data.weather) {
        const p = project(o.lat, o.lon)
        if (!visible(p) || p.z < 0.22 || !clear(p, 50)) continue
        ctx.font = '600 12px Inter Variable'
        ctx.fillStyle = '#b6dfff'
        ctx.textAlign = 'center'
        ctx.shadowBlur = 6
        ctx.shadowColor = '#001426'
        ctx.fillText(state.temp(o.temp), p.x, p.y - 8)
        ctx.shadowBlur = 0
        mark(p, o, 18)
      }
    }
    if (selected && selected.type !== 'flights') {
      const p = project(
        selected.lat,
        selected.lon,
        selected.type === 'satellites' ? selected.alt / 6371 : 0,
      )
      if (p) {
        circle(p.x, p.y, 14, '#ffffffda', 1.6)
        circle(p.x, p.y, 4, '#fff')
        mark(p, selected, 18)
      }
    }
    if (state.labels) {
      const labels = []
      ctx.font = '500 11px "Inter Variable", sans-serif'
      for (const o of cities) {
        const p = project(o.lat, o.lon)
        if (
          !visible(p) ||
          p.z < 0.39 ||
          !clear(p, 22) ||
          labels.some((a) => Math.abs(p.x - a.x) < 94 && Math.abs(p.y - a.y) < 42)
        )
          continue
        const halfWidth = ctx.measureText(o.name).width / 2 + 10
        if (
          o === selected ||
          hits.some((h) => Math.abs(h.x - p.x) < halfWidth && Math.abs(h.y - p.y + 9) < 14)
        )
          continue
        ctx.shadowBlur = 5
        ctx.shadowColor = '#000'
        ctx.font = '500 11px "Inter Variable", sans-serif'
        ctx.textAlign = 'center'
        ctx.lineWidth = 2.1
        ctx.strokeStyle = '#020812be'
        ctx.strokeText(o.name, p.x, p.y - 7)
        ctx.fillStyle = '#e6eefb'
        ctx.fillText(o.name, p.x, p.y - 7)
        ctx.fillStyle = '#f6faff'
        ctx.fillRect(p.x - 2.5, p.y - 0.6, 5, 1.2)
        ctx.fillRect(p.x - 0.6, p.y - 2.5, 1.2, 5)
        ctx.shadowBlur = 0
        labels.push(p)
        mark({ ...p, y: p.y - 6 }, o, 14)
      }
    }
    if (state.measure) {
      const { points, route } = state.measure
      ctx.save()
      if (route) {
        const path = route.path.map((p) => project(p.lat, p.lon))
        track(path, '#161312', 4)
        track(path, '#70c6ff', 2.2)
      }
      points.forEach((o, i) => {
        const p = project(o.lat, o.lon)
        if (!p) return
        ctx.fillStyle = '#84d8ff'
        ctx.fillRect(p.x - 10, p.y - 10, 20, 20)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#141413'
        ctx.font = 'bold 13px monospace'
        ctx.fillText(i ? 'B' : 'A', p.x, p.y + 5)
      })
      ctx.restore()
    }
    if (over && !drag && !state.measure && over.type !== 'flights') {
      const h = hits.find((p) => p.o.id === over.id)
      if (h) {
        let name = over.name.slice(0, 40)
        ctx.font = '600 12px "Inter Variable"'
        ctx.textAlign = 'center'
        let bw = ctx.measureText(name).width + 24,
          x = clamp(h.x, bw / 2 + 8, w - bw / 2 - 8),
          y = h.y - 46
        ctx.fillStyle = '#07121ff7'
        ctx.beginPath()
        ctx.roundRect(x - bw / 2, y, bw, 30, 8)
        ctx.fill()
        ctx.strokeStyle = '#8ec9fa77'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.fillStyle = '#fff'
        ctx.fillText(name, x, y + 19)
      }
    }
  }
  function animate(t) {
    requestAnimationFrame(animate)
    const dt = Math.min(70, t - last)
    if (dt < (paintSoftware ? 32 : 15) || document.hidden) return
    last = t
    if (state.auto && !drag && !state.selected) target.lon = wrap(target.lon + dt * 0.0024)
    const ease = state.motion ? 1 - Math.exp(-dt / (drag ? 32 : 155)) : 1
    const delta = [target.lat - view.lat, wrap(target.lon - view.lon), target.zoom - view.zoom]
    if (delta.some((x) => Math.abs(x) > 0.00015)) {
      view.lat += delta[0] * ease
      view.lon = wrap(view.lon + delta[1] * ease)
      view.zoom += delta[2] * ease
      dirty = true
    }
    if (!dirty && t - lastDraw < (state.motion ? 95 : 550)) return
    radius = base * view.zoom
    s = Math.sin(view.lat * rad)
    c = Math.cos(view.lat * rad)
    if (dirty) {
      drawBase()
      dirty = false
    }
    draw(Date.now())
    lastDraw = t
    if (++frame % 3 === 1) moved(view)
  }
  function fly(lat, lon, zoom = 1.75) {
    target = { lat: clamp(lat, -90, 90), lon: wrap(lon), zoom: clamp(zoom, 0.68, 8) }
    over = null
    dirty = true
  }
  function zoom(k) {
    target.zoom = clamp(target.zoom * k, 0.68, 8)
  }
  const find = (x, y) =>
    hits
      .filter((h) => Math.hypot(h.x - x, h.y - y) < h.r)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]?.o
  const distance = () => {
    let [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.addEventListener('webglcontextrestored', () => {
    dirty = true
    oval.needsUpdate = true
  })
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    state.auto = false
    el('rotate')?.classList.remove('active')
    drag = { x: e.x, y: e.y, ...view, walked: false }
    target = { ...view }
    if (pointers.size > 1) {
      dist0 = distance()
      zoom0 = view.zoom
      drag.walked = true
    }
  }
  canvas.onpointermove = (e) => {
    if (!drag || !pointers.has(e.pointerId)) {
      const check = find(e.x, e.y)
      if (check !== over) {
        over = check
        lastDraw = 0
      }
      canvas.style.cursor = state.measure ? 'crosshair' : over ? 'pointer' : 'grab'
      return
    }
    pointers.set(e.pointerId, e)
    if (pointers.size > 1) {
      target.zoom = clamp((zoom0 * distance()) / Math.max(1, dist0), 0.68, 8)
      return
    }
    let dx = e.x - drag.x,
      dy = e.y - drag.y
    if (Math.hypot(dx, dy) > 4) drag.walked = true
    if (!drag.walked) return
    if (state.following) state.stopFollowing()
    canvas.style.cursor = 'grabbing'
    target.lat = clamp(drag.lat + dy / (base * drag.zoom * rad), -90, 90)
    target.lon = wrap(
      drag.lon - dx / (base * drag.zoom * rad * Math.max(0.42, Math.cos(view.lat * rad))),
    )
  }
  canvas.onpointerleave = () => (over = null)
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    if (pointers.size) {
      let [p] = pointers.values()
      drag = { ...view, x: p.x, y: p.y, walked: true }
      return
    }
    if (drag && !drag.walked && e.type === 'pointerup') {
      const obj = find(e.x, e.y),
        point = unproject(e.x, e.y)
      if (state.measure) {
        if (point) state.measure.add(point)
      } else
        choose(
          obj ||
            (point && {
              ...point,
              name: 'Map point',
              type: 'place',
              id: point.lat.toFixed(3) + ',' + point.lon.toFixed(3),
            }),
        )
    }
    drag = null
    canvas.style.cursor = state.measure ? 'crosshair' : 'grab'
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY, -130, 130) * 0.0019))
  }
  canvas.onkeydown = (e) => {
    if (e.key.startsWith('Arrow')) {
      if (state.following) state.stopFollowing()
      e.preventDefault()
      fly(
        target.lat + (e.key === 'ArrowUp' ? 8 : e.key === 'ArrowDown' ? -8 : 0),
        target.lon + (e.key === 'ArrowRight' ? 12 : e.key === 'ArrowLeft' ? -12 : 0),
        target.zoom,
      )
    } else if (['+', '=', '-'].includes(e.key)) zoom(e.key === '-' ? 0.8 : 1.25)
  }
  window.addEventListener('resize', resize)
  resize()
  animate(0)
  return { fly, zoom, refresh: () => (dirty = true), center: () => ({ ...view }) }
}
