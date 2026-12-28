import { v } from 'convex/values'
import { internalAction, internalQuery } from './_generated/server'
import { internal } from './_generated/api'
import { pageOf } from './profiles'

// Recheck both the subscription and the thread after the grace period.
export const recipient = internalQuery({
  args: { reply: v.id('comments') },
  handler: async (ctx, { reply }) => {
    const row = await ctx.db.get(reply)
    if (!row?.body || !row.parent) return null
    const parent = await ctx.db.get(row.parent)
    if (!parent?.body || parent.owner === row.owner) return null
    const page = await pageOf(ctx, parent.owner)
    if (!page?.notifications) return null
    return { email: page.notifications, post: parent.post }
  },
})

export const send = internalAction({
  args: { reply: v.id('comments') },
  handler: async (ctx, args): Promise<void> => {
    const key = process.env.RESEND_API_KEY
    if (!key) return
    const recipient = await ctx.runQuery(internal.replyMail.recipient, args)
    if (!recipient) return
    const link = new URL('https://gianlucabelvisi.com/')
    link.pathname = recipient.post
    link.hash = 'comments'
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'comment-' + args.reply,
      },
      body: JSON.stringify({
        from: 'Gianluca Belvisi’s Blog <comments@replies.gianlucabelvisi.com>',
        to: [recipient.email],
        subject: 'Someone replied to your comment',
        text:
          'Read the discussion on Gianluca Belvisi’s blog:\n' +
          link.href +
          '\n\nTurn off reply emails in your profile:\nhttps://gianlucabelvisi.com/profile#notifications',
      }),
    })
    if (!response.ok) throw Error('Reply delivery failed (' + response.status + ')')
  },
})
