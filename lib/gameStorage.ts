// Existing guest keys stay unchanged. Account caches are isolated on shared browsers.
let prefix = ''
let changed: ((key: string) => void) | undefined

export function selectStorage(user?: string, notify?: typeof changed) {
  prefix = user ? 'games:' + user + ':' : ''
  changed = notify
}

export const gameStorage = {
  getItem(key: string) { return localStorage.getItem(prefix + key) },
  setItem(key: string, value: string) {
    localStorage.setItem(prefix + key, value)
    changed?.(key)
  },
  removeItem(key: string) {
    localStorage.removeItem(prefix + key)
    changed?.(key)
  },
}
