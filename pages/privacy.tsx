import SEO from '../components/SEO'
import styles from '../styles/Privacy.module.css'

export default function Privacy() {
  return (
    <article className={styles.page}>
      <SEO title="Privacy policy" path="/privacy"
        description="How Gianluca Belvisi’s blog uses sign-in details, comments, game saves and reading activity." />
      <h1>Privacy policy</h1>
      <p className={styles.intro}>
        I’m Gianluca Belvisi. You can read my blog and play as a guest. An account lets you
        comment, vote on comments and pick up your games on another device.
      </p>

      <h2>Signing in with Google or email</h2>
      <p>
        Clerk manages accounts and uses cookies to keep you signed in. If you choose Google,
        Google shares your account identifier, email address and basic profile, including your
        name and profile picture, with Clerk for this blog. Clerk uses these details to identify
        you, manage your account and show your profile. The blog doesn’t request access to your
        Gmail, Drive or contacts.
      </p>
      <p>
        You can also use email and password. Convex, the database behind the blog, uses your
        account identifier to connect you to your comments, votes and saved games. Your sign-in
        email isn’t displayed alongside them.
      </p>

      <h2>What other readers can see</h2>
      <p>
        When you comment, anyone can read your comment, public display name, posting date and
        vote total. Your account photo, including a photo from Google, can appear beside your
        comments. Clerk hosts uploaded photos and Convex stores the picture link and your
        chosen name. Convex also records who voted so you can undo your vote.
      </p>
      <p>
        You can edit or delete your comments while signed in. If someone has replied, deleting
        your comment leaves a placeholder so the replies still make sense.
      </p>

      <p>
        You can choose to publish a player page in your profile. It shows your player name,
        game statistics and achievements to anyone with the link. Your comment byline links
        to it until you switch sharing off. Reading history stays in this browser.
      </p>
      <p>
        If you opt into reply emails, Convex stores your verified email address and sends it
        to Resend to deliver a link to the discussion. Turn off reply emails in your profile
        to remove the address from the notification settings.
      </p>

      <h2>Games and this device</h2>
      <p>
        Your browser stores preferences, reading progress, game data and some voting history.
        Games can save player IDs, scores and progress in Convex even when you play as a guest.
        Signing in can link existing guest saves to your account. Other players may see your
        game profile, scores and contributions in leaderboards and shared games.
      </p>
      <p>
        Signing out can leave cached saves on this device. Clearing site data removes local
        copies and may also erase unsynced progress. It doesn’t delete server records.
        My progress lets you reset linked game saves across devices. A retired game identifier
        is kept to prevent old devices from restoring the deleted save.
      </p>

      <h2>Visits and newsletters</h2>
      <p>
        Netlify serves this site and receives connection details such as your IP address and
        requested page. Convex counts views, reactions and poll answers.
        {process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN && ' Plausible measures page views and outbound link clicks without analytics cookies.'}
      </p>
      <p>
        If you subscribe, Mailchimp receives the address and any name you enter to deliver
        the newsletter. You can unsubscribe using the link in any newsletter.
      </p>

      <h2>Access and deletion</h2>
      <p>
        Account details, public comments and game saves are stored across visits. You can
        manage your profile in the account menu or revoke Google access in your{' '}
        <a href="https://myaccount.google.com/connections">Google account</a>. Revoking access
        stops the connection but doesn’t erase data already stored by the blog.
      </p>
      <p>
        To ask about your data or request a copy, correction or deletion, email me at{' '}
        <a href="mailto:popippo@gmail.com">popippo@gmail.com</a>. Please mention which account
        or game you mean. Never send a password or verification code.
      </p>
    </article>
  )
}
