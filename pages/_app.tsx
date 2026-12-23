import "@/styles/globals.css";
import "@/styles/utils.css";
import "@/styles/blog.css";
import type { AppProps } from "next/app";
import Script from "next/script";
import Head from "next/head";
import React from "react";
import { ThemeProvider } from "../contexts/ThemeContext";
import { useRouter } from "next/router";
import Header from "../components/Header";
import SiteFooter from "../components/SiteFooter";
import RouteProgress from "../components/RouteProgress";
import { isDarkOnlyRoute } from "../lib/routes";
import { projectForPath } from "../lib/projects";
import { installViewTransitions } from "../lib/viewTransitions";
import { ConvexProvider } from "convex/react";
import { convex } from "../lib/convex";
import { fraunces } from "../fonts/fraunces";
import { literata } from "../fonts/literata";
import { inter } from "../fonts/inter";

// Privacy-friendly, cookie-less analytics. Off unless the domain is configured (see .env.example).
const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();

  // Browse pages (home, archive, tags, search) are always dark; posts respect the toggle
  const forceTheme = isDarkOnlyRoute(router.pathname) ? 'dark' : undefined;

  // Projects (games, maps, walkthroughs) take the whole screen: no site header or footer there. Their own ☰ button
  // opens the blog menu (components/BlogMenu.tsx), which is the way back.
  const fullScreen = !!projectForPath(router.pathname);

  // Page transitions: card image grows into the post hero, the sheet slides up (lib/viewTransitions.ts)
  React.useEffect(() => installViewTransitions(), []);

  // Register PWA service worker (production only — avoids stale SW in dev)
  React.useEffect(() => {
    if (
      process.env.NODE_ENV === 'production' &&
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* swallow — SW registration is best-effort */
      });
    }
  }, []);

  return (
    <ThemeProvider forceTheme={forceTheme} defaultTheme="light">
      {PLAUSIBLE_DOMAIN && process.env.NODE_ENV === 'production' && (
        <Script
          defer
          data-domain={PLAUSIBLE_DOMAIN}
          src="https://plausible.io/js/script.outbound-links.js"
          strategy="afterInteractive"
        />
      )}
      <Head>
        {/* viewport-fit=cover: the phone tab bar sits above the home indicator via env(safe-area-inset-bottom) */}
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" key="viewport" />
      </Head>
      {/* the files are in fonts/; the tokens that use these live in styles/globals.css */}
      <style jsx global>{`
        :root {
          --font-display-face: ${fraunces};
          --font-text-face: ${literata};
          --font-ui-face: ${inter};
        }
      `}</style>
      {!fullScreen && <a href="#main-content" className="skip-link">Skip to content</a>}
      <RouteProgress />
      {!fullScreen && <Header />}
      <main id="main-content">
        {/* Convex powers the live counters (views, reactions, polls). Without a backend URL the page renders without it. */}
        {convex ? (
          <ConvexProvider client={convex}>
            <Component {...pageProps} />
          </ConvexProvider>
        ) : (
          <Component {...pageProps} />
        )}
      </main>
      {!fullScreen && <SiteFooter />}
    </ThemeProvider>
  );
}
