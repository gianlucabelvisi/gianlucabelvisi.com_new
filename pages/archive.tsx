import { useState } from 'react'
import { GetStaticProps } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import SEO from '../components/SEO'
import { getCardImage, toCardPost } from '../components/PostCard'
import { getAllPostsSummary } from '../lib/posts'
import { PROJECTS } from '../lib/projects'
import { formatDateShort, getYear } from '../lib/dateUtils'
import { getAllHashtags, TagInfo } from '../lib/hashtags'
import styles from '../styles/ListingPage.module.css'
import archive from '../styles/Archive.module.css'

interface Entry {
  kind: 'Posts' | 'Projects'
  title: string
  href: string
  date: string
  image: string | null
  minutes?: number
}

interface ArchiveProps {
  entries: Entry[]
  topTags: TagInfo[]
}

const filters = ['All', 'Posts', 'Projects'] as const

export default function Archive({ entries, topTags }: ArchiveProps) {
  const [filter, setFilter] = useState<typeof filters[number]>('All')
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const years = new Map<number, Entry[]>()
  for (const entry of entries) {
    if (filter !== 'All' && filter !== entry.kind) continue
    if (!entry.title.toLowerCase().includes(search)) continue
    const year = getYear(entry.date)
    if (!years.has(year)) years.set(year, [])
    years.get(year)!.push(entry)
  }

  return (
    <div className={`${styles.page} ${archive.page}`}>
      <SEO title="Archive" description="Browse posts and projects by year or search by title." path="/archive" />
      <header>
        <p className={styles.kicker}>Browse</p>
        <h1 className={styles.title}>
          Everything, <em>{entries.length} entries</em> deep
        </h1>
      </header>

      <form className={archive.search} role="search" action="/search" onSubmit={event => event.preventDefault()}>
        <label htmlFor="browse-search" className="sr-only">Search titles</label>
        <input
          id="browse-search"
          name="q"
          type="search"
          className={styles.searchInput}
          placeholder="Search titles…"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </form>
      <div className={archive.filters} role="group" aria-label="Entry type">
        {filters.map(kind => (
          <button key={kind} aria-pressed={kind === filter} onClick={() => setFilter(kind)}>{kind}</button>
        ))}
      </div>
      <details className={archive.shortcuts}>
        <summary>Years and topics</summary>
        <nav className={archive.links} aria-label="Jump to year">
          {Array.from(years.keys(), year => <a key={year} href={`#year-${year}`}>{year}</a>)}
        </nav>
        <nav className={archive.links} aria-label="Popular tags">
          {topTags.map(({ tag, slug }) => <Link key={slug} href={`/tags/${slug}`}>#{tag}</Link>)}
          <Link href="/tags">All tags →</Link>
        </nav>
      </details>

      {years.size === 0 && <p role="status">No matches. Try a different title or filter.</p>}
      {Array.from(years, ([year, items]) => (
        <section key={year} id={`year-${year}`} className={archive.year} aria-labelledby={`heading-${year}`}>
          <h2 id={`heading-${year}`}>{year}</h2>
          {items.map(entry => (
            <Link key={entry.href} href={entry.href} className={archive.row} prefetch={false}>
              <span className={archive.thumb} data-vt-image>
                {entry.image && <Image src={entry.image} alt="" fill sizes="(max-width: 700px) 80px, 112px" />}
              </span>
              <span>
                {entry.kind === 'Projects' && <span className={archive.label}>Project</span>}
                {entry.title}
                <span className={archive.meta}>
                  <time dateTime={entry.date}>{formatDateShort(entry.date)}</time>
                  {entry.minutes !== undefined && ` · ${entry.minutes} min`}
                </span>
              </span>
            </Link>
          ))}
        </section>
      ))}
    </div>
  )
}

export const getStaticProps: GetStaticProps<ArchiveProps> = async () => {
  const posts = getAllPostsSummary()
  const entries: Entry[] = posts.map(post => ({
    kind: 'Posts',
    title: post.frontmatter.title,
    href: `/${post.slug}`,
    date: post.frontmatter.date,
    image: getCardImage(toCardPost(post)),
    minutes: post.readingTime,
  }))
  for (const { publishedAt, title, href, image } of PROJECTS) {
    if (publishedAt) entries.push({ kind: 'Projects', title, href, image, date: publishedAt })
  }
  entries.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  return {
    props: { entries, topTags: getAllHashtags(posts).slice(0, 12) },
    revalidate: 3600,
  }
}
