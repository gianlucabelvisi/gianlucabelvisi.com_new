import { CanvasTexture, SRGBColorSpace } from 'three'

/** Neutral, tintable surfaces. Keep the grain fixed as a piece turns. */
export function surface(kind: 'maple' | 'paper') {
  const wood = kind === 'maple'
  const canvas = document.createElement('canvas')
  const size = wood ? 768 : 256
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(size, size)
  let seed = 53
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(1664525, seed) + 1013904223) | 0
      const noise = (seed >>> 0) / 4294967296
      const i = 4 * (y * size + x)
      let grain = noise * (wood ? 23 : 39)
      if (wood) {
        const v = y + 6 * Math.sin(x * 0.016 + y * 0.025) + 2 * Math.sin(x * 0.035 + y * 0.052)
        grain += 9 * Math.sin(v * 0.43) + 24 * Math.pow(Math.abs(Math.cos(v * 0.084)), 18) + 6 * Math.sin(v * 2)
      }
      pixels.data[i] = 255 - grain * (wood ? 0.48 : 0.82)
      pixels.data[i + 1] = 255 - grain * 0.84
      pixels.data[i + 2] = 255 - grain
      pixels.data[i + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  if (!wood) {
    // Short, randomly angled fibres soften the perfectly regular mesh facets.
    for (let n = 0; n < 1600; n++) {
      seed = (Math.imul(1664525, seed) + 1013904223) | 0
      const x = seed & 255,
        y = (seed >>> 8) & 255,
        phase = seed >>> 16
      ctx.strokeStyle = n % 2 ? '#ffffff66' : '#75391422'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.sin(phase) * 5, y + Math.cos(phase) * 5)
      ctx.stroke()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
