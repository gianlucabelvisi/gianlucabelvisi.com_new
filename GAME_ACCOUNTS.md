# Optional game accounts

The blog runs without Clerk. To enable sign-in on a test deployment, use a Clerk app with Google and email verification codes enabled. Create the Clerk JWT template named `convex` with audience `convex` and the default user ID subject. Set `CLERK_JWT_ISSUER_DOMAIN` in that Convex deployment to the template’s issuer URL.

Deploy the Convex schema, functions and auth config together. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and the matching `NEXT_PUBLIC_CONVEX_URL` in Next.js and rebuild. The browser only needs the publishable key. Removing that key and rebuilding disables the account UI.

## Check with two browser profiles

1. Play Avanti and Rank & File as a guest. Start Tetratro and stop between rounds. Sign in from the blog header. The first linked device supplies each game's player code or ID.
2. Sign in on a fresh browser. Open all three games from Continue playing. Check the two learning profiles and resume Tetratro. The normal rule for abandoning an active round still applies.
3. Sign out. Check that the signed-in saves disappear from the guest shelf. A guest save on another browser stays separate when that account already has a linked save.
4. Save different Tetratro checkpoints in two tabs. The stale tab should show a sync warning. Reloading accepts the server copy.

The account index is private. Existing Avanti and Rank & File codes still grant access to those game profiles. Keep them private. Reading history stays on the device. Signing out switches storage namespaces and leaves the account cache on disk.

## Post discussions and avatars

The same Clerk and Convex configuration enables discussions on listed articles. Deploy the comments functions and schema together with the frontend. The public thread key is the post path. Changing that path requires migrating the matching comments. Existing Giscus discussions are not imported.

Anyone can read the thread. A signed-in reader chooses a public byline on their first comment. Byline text is not a verified identity. The account menu and comment composer both upload photos to Clerk. Uploading through those controls updates the shared commenter profile, including earlier comments. The public query omits account identifiers and email addresses.

To grant a moderator permission to delete other readers' comments, set the server-only Convex variable `COMMENT_MODERATOR` to that account's exact token identifier (`https://clerk.gianlucabelvisi.com|<Clerk user ID>` in production). With this unset, only authors can delete their comments. Removing a thread starter preserves replies.

For a smoke test, open a listed post as a guest and check that writing requires sign-in. In a test account upload a small photo and post a comment. In another account reply and toggle an upvote, then check that editing the first account's comment is unavailable. Delete the original comment and then the reply. Check that the placeholder disappears.
