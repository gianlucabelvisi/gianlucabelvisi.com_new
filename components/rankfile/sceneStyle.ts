import type { CSSProperties } from 'react'

export function sceneStyle(world: number): CSSProperties {
  return {
    '--scene': `url(/rankfile/${world}.webp)`,
    '--portrait-scene': `url(/rankfile/${world}-portrait.webp)`,
  } as CSSProperties
}
