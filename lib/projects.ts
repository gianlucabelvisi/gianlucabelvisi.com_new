/**
 * Side projects shown under "Projects" (homepage row, header dropdown on desktop, Projects tab on mobile, /projects page).
 * Add a new project here: it appears everywhere at once. Covers live in public/projects/ (1200 × 750).
 */
export interface Project {
  /** Keep the full-screen route available without listing it in cards or menus. */
  unlisted?: boolean
  /** ISO publication date for projects included in Browse. */
  publishedAt?: string
  slug: string
  href: string
  title: string
  /** Short label above the title */
  kicker: string
  /** One or two sentences for the cards */
  blurb: string
  image: string
  /** Shown in the mobile back bar on the project's page */
  shortTitle: string
  /** What you can do in there, as short verbs for the card */
  verbs: string[]
  /** Label of the main button, e.g. "Walk in" */
  enter: string
  /** Slug of the post that tells this project's story, if there is one. Ignored until that post is listed. */
  story?: string
}

const allProjects: Project[] = [
  {
    slug: 'tornante',
    publishedAt: '2026-12-20',
    href: '/tornante',
    title: 'Tornante',
    shortTitle: 'Tornante',
    kicker: 'Rally prototype',
    blurb: 'Pick a rally car and race three rivals over asphalt and gravel at Passo Verde. Three laps, four cars, one very slippery hairpin.',
    image: '/projects/tornante.jpg',
    verbs: ['Choose a car', 'Race', 'Drift'],
    enter: 'Enter the rally',
  },
  {
    slug: 'apartment',
    href: '/apartment',
    title: 'Our Copenhagen apartment',
    shortTitle: 'Apartment',
    kicker: '3D walkthrough',
    blurb: 'Walk through our flat in Sluseholmen, try real furniture from Danish shops, and watch the light change through the day.',
    image: '/projects/apartment.jpg',
    verbs: ['Walk', 'Furnish', 'Day & night'],
    enter: 'Walk in',
    story: 'home-styling-rabbit-hole',
  },
  {
    slug: 'pantelleria',
    unlisted: true,
    href: '/pantelleria',
    title: 'Pantelleria in 3D',
    shortTitle: 'Pantelleria',
    kicker: 'Island guide',
    blurb: 'Walk from the harbour to the wine shop, take a Vespa to Campobello or fly over the lake. Send a postcard from your favourite spot.',
    image: '/projects/pantelleria.jpg',
    verbs: ['Drive', 'Fly', 'Walk', 'Rally'],
    enter: 'Enter the island',
  },
  {
    slug: 'lund-apartment',
    unlisted: true,
    href: '/lund-apartment',
    title: 'My old flat in Lund',
    shortTitle: 'Lund flat',
    kicker: '3D walkthrough',
    blurb: 'Rådmansgatan 1A rebuilt from the floor plan and the listing photos: open the doors and the fridge, switch the lamps, watch the day go by.',
    image: '/projects/lund-apartment.jpg',
    verbs: ['Walk', 'Open things', 'Day & night'],
    enter: 'Walk in',
  },
  {
    slug: 'tetratro',
    publishedAt: '2026-12-14',
    href: '/tetratro',
    title: 'Tetratro',
    shortTitle: 'Tetratro',
    kicker: 'Game',
    blurb: 'A Tetris roguelike in the People\u2019s Republic of Tetrograd: meet the quota, hire comrades who bend the rules, pay for every boon with a bane.',
    image: '/projects/tetratro.jpg',
    verbs: ['Play', 'Hire comrades', 'Meet the quota'],
    enter: 'Clock in',
  },
  {
    slug: 'avanti',
    publishedAt: '2026-12-14',
    href: '/avanti',
    title: 'Avanti!',
    shortTitle: 'Avanti',
    kicker: 'Italian course',
    blurb: 'Italian grammar played like a game: travel from Rome to Puglia through 67 chapters, with a 3D character, a tarantella soundtrack and explanations in English, Russian, Spanish or French.',
    image: '/projects/avanti.jpg',
    verbs: ['Dress up', 'Learn', 'Earn stars'],
    enter: 'Iniziamo',
  },
  {
    slug: 'rank-and-file',
    publishedAt: '2026-12-14',
    href: '/rank-and-file',
    title: 'Rank & File',
    shortTitle: 'Rank & File',
    kicker: 'Training',
    blurb: 'Learn chess notation like a language: name squares and moves on a 3D board before the ten-second clock runs out, level by level, with a daily streak.',
    image: '/projects/rank-and-file.jpg',
    verbs: ['Spot squares', 'Name moves', 'Keep the streak'],
    enter: 'Start training',
  },
]

export const PROJECTS = allProjects.filter(project => !project.unlisted)

/** The project whose page this is, if any (pages below it, like Rank & File's shared links, count too) */
export function projectForPath(pathname: string): Project | undefined {
  return allProjects.find(p => pathname === p.href || pathname.startsWith(`${p.href}/`))
}
