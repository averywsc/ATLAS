// Keep map selection and all overlays in the same coordinate system as the WebGL view.
// Cap pixel work on high-DPI displays and reuse buffers when the camera moves.
export function softwareEarth(canvas) {
  const ctx = canvas.getContext('2d')
  const maps = new WeakMap()
  const read = (image) => {
    if (!image) return null
    if (!maps.has(image)) {
      const sheet = document.createElement('canvas')
      sheet.width = 2048
      sheet.height = 1024
      const pixels = sheet.getContext('2d')
      pixels.drawImage(image, 0, 0, 2048, 1024)
      maps.set(image, pixels.getImageData(0, 0, 2048, 1024).data)
    }
    return maps.get(image)
  }
  let frame
  return ({ w, h, cx, cy, radius, uniforms }) => {
    const scale = Math.min(1, Math.sqrt(480000 / (w * h)))
    const width = Math.round(w * scale),
      height = Math.round(h * scale)
    if (!frame || frame.width !== width || frame.height !== height) {
      canvas.width = width
      canvas.height = height
      frame = ctx.createImageData(width, height)
    }
    const out = frame.data,
      day = read(uniforms.dayTex.value.image),
      night = read(uniforms.nightTex.value.image)
    const mode = uniforms.mode.value,
      axis = uniforms.axis.value
    const c = Math.cos(axis.x),
      s = Math.sin(axis.x),
      offset = axis.y / (Math.PI * 2) + 1.5
    const oval = uniforms.showOval.value && uniforms.oval.value.image.data
    out.fill(0)
    for (let j = 0; j < height; j++) {
      const y = (cy - ((j + 0.5) * h) / height) / radius
      if (Math.abs(y) > 1) continue
      for (let i = 0; i < width; i++) {
        const x = (((i + 0.5) * w) / width - cx) / radius
        const d = 1 - y * y - x * x
        if (d < 0) continue
        const z = Math.sqrt(d)
        const u = (offset + Math.atan2(x, z * c - y * s) / (2 * Math.PI)) % 1
        const v = 0.5 - Math.asin(Math.max(-1, Math.min(1, y * c + z * s))) / Math.PI
        const m = (Math.min(1023, Math.floor(v * 1024)) * 2048 + Math.floor(u * 2048)) * 4
        const light =
          mode === 1 ? 0 : mode === 2 ? 0.75 : Math.max(0, Math.min(1, 0.27 - 0.87 * x + 0.46 * y))
        const rim = (1 - z) ** 3
        const val = oval ? oval[Math.round((1 - v) * 180) * 360 + (Math.round(u * 360) % 360)] : 0
        const mix = Math.min(0.8, val / 45)
        const p = (j * width + i) * 4
        out[p] =
          ((day?.[m] ?? 15) * (0.14 + 0.83 * light) + (night?.[m] ?? 0) * (1 - light) + 30 * rim) *
            (1 - mix) +
          mix * Math.min(255, 10 + val * 2)
        out[p + 1] =
          ((day?.[m + 1] ?? 56) * (0.26 + 0.77 * light) +
            (night?.[m + 1] ?? 0) * (1 - light) +
            105 * rim +
            6) *
            (1 - mix) +
          mix * 241
        out[p + 2] =
          ((day?.[m + 2] ?? 108) * (0.45 + 0.62 * light) +
            (night?.[m + 2] ?? 0) * 0.64 * (1 - light) +
            180 * rim +
            20) *
            (1 - mix) +
          mix * 155
        out[p + 3] = 255
      }
    }
    ctx.putImageData(frame, 0, 0)
  }
}
