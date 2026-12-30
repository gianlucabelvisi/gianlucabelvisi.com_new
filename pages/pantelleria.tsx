import { useEffect, useRef } from 'react'
import Head from 'next/head'
import styles from '../styles/Moved.module.css'

/**
 * Pantelleria moved to its own site, pantelleria.world (its own repository). This page sends visitors there with what
 * they had here: the new site can't read this site's browser storage, so their islander, progress (localStorage `pan.*`)
 * and postcards (IndexedDB `pan.postcards`) go along as a form post, which the site's server/src/arrive.js unpacks.
 * A post and not a link, because pan.player is the secret that makes an islander yours.
 */
const SITE = 'https://pantelleria.world'
/** Cloudflare takes 100 MB at most. Newest postcards first; any that don't fit stay in this browser */
const MAX_PHOTOS = 60_000_000

type Postcard = { id: number; img?: string }

async function postcards(): Promise<Postcard[]> {
  // opening a database that isn't there would create it
  if (indexedDB.databases && !(await indexedDB.databases()).some(d => d.name === 'pan.postcards')) return []
  const all = await new Promise<Postcard[]>((resolve, reject) => {
    const open = indexedDB.open('pan.postcards', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('photos', { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const all = open.result.transaction('photos').objectStore('photos').getAll()
      all.onsuccess = () => resolve(all.result)
      all.onerror = () => reject(all.error)
    }
  })
  let room = MAX_PHOTOS
  return all.sort((a, b) => b.id - a.id).filter(p => (room -= p.img?.length ?? 0) > 0)
}

async function leave() {
  // `npm run dev` of the map on this computer, when the blog runs here too
  const site = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : SITE
  const search = new URLSearchParams(location.search)
  search.delete('cx')   // where the old page was told to find its servers
  search.delete('ws')
  const to = (search.size ? `?${search}` : '') + location.hash

  const keys: Record<string, string> = {}
  let photos: Postcard[] = []
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('pan.')) keys[key] = localStorage.getItem(key) ?? ''
    photos = await Promise.race([postcards(), new Promise<Postcard[]>(resolve => setTimeout(resolve, 8000, []))])
  } catch { /* storage is off, or no album */ }
  if (!Object.keys(keys).length && !photos.length) return location.replace(`${site}/${to}`)

  const form = document.createElement('form')
  form.method = 'post'
  form.enctype = 'text/plain'
  form.action = `${site}/arrive`
  const field = document.createElement('input')
  field.type = 'hidden'
  field.name = 'd'
  field.value = JSON.stringify({ to, keys, photos }).replace(/</g, '\\u003c')
  form.append(field)
  document.body.append(form)
  form.submit()
}

export default function Pantelleria() {
  const left = useRef(false)
  useEffect(() => {
    // Back from the new site: stay here, or Back would never get past this page
    const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    if (left.current || visit?.type === 'back_forward') return
    left.current = true
    void leave()
  }, [])

  return (
    <div className={styles.page}>
      <Head>
        <title>Pantelleria in 3D has moved</title>
        <meta name="description" content="The island in 3D now lives at pantelleria.world." key="description" />
        <link rel="canonical" href={SITE} key="canonical" />
      </Head>
      <h1>Pantelleria has its own island now</h1>
      <p>Taking you to <a href={SITE} onClick={e => { e.preventDefault(); void leave() }}>pantelleria.world</a>, with your islander and your postcards.</p>
    </div>
  )
}
