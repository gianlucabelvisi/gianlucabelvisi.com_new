// Writes scripts/avanti-voice/lines.json: every Italian line Avanti can read aloud, by clip id; and says which have no clip.
import { build } from 'esbuild'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..')
const { outputFiles } = await build({ entryPoints: [join(root, 'lib/avanti/voiceLines.ts')], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error' })
const { voiceLines } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
const lines = voiceLines()
writeFileSync(join(here, 'lines.json'), JSON.stringify(lines, null, 1))
const missing = Object.entries(lines).filter(([id]) => !existsSync(join(root, `public/avanti/voce/${id}.mp3`)))
console.log(`${Object.keys(lines).length} lines, ${missing.length} without a clip`)
for (const [id, text] of missing.slice(0, 40)) console.log(` ${id}  ${text}`)
