import AvatarUpload from './AvatarUpload'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { ClerkProvider, SignInButton, useAuth } from '@clerk/nextjs'
import { ConvexProvider, useConvexAuth } from 'convex/react'
import { ConvexProviderWithClerk } from 'convex/react-clerk'
import { useRouter } from 'next/router'
import { convex } from '../lib/convex'
import { api } from '../convex/_generated/api'
import { connectGames, games, recentGames } from '../lib/gameAccount'
import { selectStorage } from '../lib/gameStorage'

const enabled = !!(convex && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
const empty: string[] = []
const Recent = createContext<string[]>([])
export function useRecentGames() {
  const account = useContext(Recent)
  const [local, setLocal] = useState<string[]>([])
  useEffect(() => {
    const refresh = () => setLocal(recentGames())
    refresh()
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [account])
  return Array.from(new Set([...account, ...local]))
}

export function AccountButton() {
  return enabled ? <Controls /> : null
}

function Controls() {
  const { isLoaded, isSignedIn } = useAuth()
  if (!isLoaded) return null
  return isSignedIn ? <AvatarUpload menu /> : (
    <SignInButton mode="modal">
      <button type="button" title="Save your games across devices" style={{
        color: 'inherit', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer',
        background: 'transparent', border: '1px solid currentColor', borderRadius: 24, padding: '7px 13px',
      }}>Sign in</button>
    </SignInButton>
  )
}

export default function GameAccount({ children }: { children: ReactNode }) {
  if (!enabled) return convex ? <ConvexProvider client={convex}>{children}</ConvexProvider> : children
  return <ClerkProvider>
    <ConvexProviderWithClerk client={convex!} useAuth={useAuth}>
      <Session>{children}</Session>
    </ConvexProviderWithClerk>
  </ClerkProvider>
}

function Session({ children }: { children: ReactNode }) {
  const { isLoaded, userId } = useAuth()
  const { isAuthenticated, isLoading } = useConvexAuth()
  const { pathname } = useRouter()
  const [ready, setReady] = useState<string>()
  const [recent, setRecent] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [offline, setOffline] = useState(false)
  const session = offline ? 'guest' : userId || 'guest'
  const game = games.some(g => pathname === '/' + g)

  useEffect(() => {
    let active = true
    const warn = () => { if (active) setFailed(true) }
    const timeout = setTimeout(warn, 8000)
    async function prepare() {
      if (!offline && !isLoaded) return
      if (offline || !userId) {
        selectStorage()
        setRecent(recentGames())
      } else {
        if (!isAuthenticated) {
          if (!isLoading) warn()
          return
        }
        const rows = await convex!.query(api.accounts.mine, { user: userId })
        if (!active) return
        setRecent(connectGames(userId, rows, warn))
      }
      clearTimeout(timeout)
      setFailed(false)
      setReady(session)
    }
    prepare().catch(warn)
    return () => { active = false; clearTimeout(timeout) }
  }, [isLoaded, userId, isAuthenticated, isLoading, offline, session])

  return <Recent.Provider value={ready === session ? recent : empty}>
    {failed && <div role="alert" style={{ position:'fixed', bottom:16, left:16, zIndex:99999, background:'#222', color:'white', padding:12 }}>
      Game sync interrupted. {ready !== session && <button onClick={() => setOffline(true)}>Play as guest</button>} <button onClick={() => location.reload()}>Reload</button>
    </div>}
    {game && ((!offline && !isLoaded) || ready !== session) ? <p role="status">Loading games…</p> : children}
  </Recent.Provider>
}
