# Fonts

The site's typefaces, kept here so a build never depends on Google Fonts answering (a bad answer failed a deploy on
2026-12-22). One `.ts` per family, each exporting a `font-family` value to put in a CSS variable.

- Every family is split by script, like Google does, so a reader only downloads the letters a page uses: `latin`,
  `latin-ext` (č, ł, ő...) and `cyrillic`. The latin part comes last because it carries the fallback font.
- `next/font` reads its options at build time, so they must be written out as plain values.
- Next shares CSS between the project pages, so a preloaded project font is preloaded on all of them. That's why
  Tetratro's fonts and the mono have `preload: false`: they load when a page first uses them.
- Files are from Fontsource (`@fontsource-variable/<family>` on npm). All are under the SIL Open Font License: `OFL.txt`.
