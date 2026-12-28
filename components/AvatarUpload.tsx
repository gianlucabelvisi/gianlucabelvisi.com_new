import { UserButton, useUser } from '@clerk/nextjs'
import { useMutation } from 'convex/react'
import { useRef, useState } from 'react'
import { api } from '../convex/_generated/api'
import styles from './Comments.module.css'

export default function AvatarUpload({ menu = false }: { menu?: boolean }) {
  const { user } = useUser()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const update = useMutation(api.comments.updateAvatar)
  const pick = () => {
    if (!busy) input.current?.click()
  }
  async function upload(file?: File) {
    if (!user || !file || busy) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPG, PNG or WebP up to 5 MB.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await user.setProfileImage({ file })
      const updated = await user.reload()
      try {
        await update({ avatar: updated.imageUrl })
      } catch {
        setError('Photo saved. Your comments will refresh when you next post.')
      }
    } catch {
      setError('Could not upload this photo. Try a smaller JPG or PNG.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <input
        hidden
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Profile photo"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void upload(file)
        }}
      />
      {menu ? (
        <UserButton>
          <UserButton.MenuItems>
            <UserButton.Link label="My profile & progress" href="/profile" labelIcon={<span aria-hidden="true">★</span>} />
            <UserButton.Action
              label="Upload avatar"
              labelIcon={
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M3 7h4l2-3h6l2 3h4v13H3Z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              }
              onClick={pick}
            />
            <UserButton.Action label="manageAccount" />
            <UserButton.Action label="signOut" />
          </UserButton.MenuItems>
        </UserButton>
      ) : (
        <button
          className={styles.photo}
          type="button"
          onClick={pick}
          disabled={busy}
          title="Upload avatar"
          aria-label="Upload avatar"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {user && <img src={user.imageUrl} alt="" width="40" height="40" />}
          <span>+</span>
        </button>
      )}
      {(error || busy) && (
        <div role="status" className={styles.toast}>
          {error || 'Uploading photo…'}
          {error && (
            <button type="button" onClick={() => setError('')}>
              Dismiss
            </button>
          )}
        </div>
      )}
    </>
  )
}
