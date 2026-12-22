/* eslint-disable @next/next/no-img-element -- drawn by next/og, not a web page */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { NextApiRequest, NextApiResponse } from 'next'
import { ImageResponse } from 'next/og'
import { renderToStaticMarkup } from 'react-dom/server'
import Avatar from '../../components/rankfile/Avatar'
import { isLink, linkPreview } from '../../lib/rankfile/linkPreview'

const INK = '#432518'
// spelled out so the build's file tracer packs them with the function
const files = () => Promise.all([
  readFile(path.join(process.cwd(), 'public/rankfile/nunito-latin.woff')),
  readFile(path.join(process.cwd(), 'public/rankfile/nunito-cyrillic.woff')),
  readFile(path.join(process.cwd(), 'public/rankfile/card.jpg')),
])

/** The picture a chat shows for a shared Rank & File link: the sender's avatar, and the score to beat */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { kind, id } = req.query
  const p = isLink(kind, id) ? await linkPreview(kind, id as string) : null
  if (!p) { res.redirect(302, '/rankfile/og.jpg'); return }
  try {
    const [latin, cyrillic, scene] = await files()
    const svg = renderToStaticMarkup(<Avatar spec={p.avatar} size={360} />).match(/<svg[\s\S]*<\/svg>/)![0]
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    const image = new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', padding: '30px 56px', fontFamily: 'Nunito, NunitoCyrillic', color: INK }}>
          <img alt="" src={`data:image/jpeg;base64,${scene.toString('base64')}`} width={1200} height={630} style={{ position: 'absolute', left: 0, top: 0 }} />
          <div style={{ display: 'flex', flexDirection: 'column', width: 640, height: 400 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
              <img alt="" src={`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`} width={160} height={160} />
              <div style={{ display: 'flex', flexDirection: 'column', width: 420 }}>
                <div style={{ display: 'flex', fontSize: p.name.length > 10 ? 44 : 62, lineHeight: 1.1 }}>{p.name}</div>
                <div style={{ display: 'flex', fontSize: 38, lineHeight: 1.2, color: '#76503a' }}>{p.score === undefined ? 'invites you to play' : 'scored'}</div>
              </div>
            </div>
            <div style={{ display: 'flex', fontSize: p.score === undefined ? 88 : 128, lineHeight: 1, marginTop: 8, color: '#b04722' }}>{p.score === undefined ? 'Rank & File' : p.score.toLocaleString('en-GB')}</div>
            <div style={{ display: 'flex', fontSize: 34, marginTop: 2 }}>{p.score === undefined ? 'Speak fluent chess' : `Beat it: ${p.round}`}</div>
          </div>
        </div>
      ),
      { width: 1200, height: 630, fonts: [{ name: 'Nunito', data: latin, weight: 900 }, { name: 'NunitoCyrillic', data: cyrillic, weight: 900 }] },
    )
    const png = Buffer.from(await image.arrayBuffer())
    // chats skip heavy pictures, and as a PNG this is a megabyte
    const jpg = await import('sharp').then(({ default: sharp }) => sharp(png).jpeg({ quality: 82 }).toBuffer()).catch(() => null)
    res.setHeader('Content-Type', jpg ? 'image/jpeg' : 'image/png')
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800')
    res.send(jpg ?? png)
  } catch (e) {
    console.error('rankfile-card', e)
    res.redirect(302, '/rankfile/og.jpg')
  }
}
