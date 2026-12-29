import { CanvasTexture, SRGBColorSpace } from 'three'

let grainCanvas: HTMLCanvasElement | undefined

/** Neutral, tintable surfaces. Keep the grain fixed as a piece turns. */
export function maple() {
  // All pieces use identical pixels. Keep independently disposable GPU textures.
  grainCanvas ??= drawGrain()
  const texture = new CanvasTexture(grainCanvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function drawGrain() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(size, size)
  let seed = 53
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(1664525, seed) + 1013904223) | 0
      const noise = (seed >>> 0) / 4294967296
      const i = 4 * (y * size + x)
      // Periodic along the circumference so turned pieces have no vertical seam.
      const a = 2 * Math.PI * x / size
      const v = y + 6 * Math.sin(a + y * .025) + 2 * Math.sin(3 * a + y * .052)
      const grain = 17 + 20 * noise + 11 * Math.sin(v * .43)
        + 32 * Math.pow(Math.abs(Math.cos(v * .084)), 16) + 5 * Math.sin(v * 2)
      pixels.data[i] = 255 - grain * .5
      pixels.data[i + 1] = 255 - grain * .77
      pixels.data[i + 2] = 255 - grain
      pixels.data[i + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}
