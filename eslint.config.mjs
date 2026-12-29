import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'node_modules/**',
    'public/**',
    'apartment-src/**', // walkthrough sources (Blender/three.js build kit), not part of the Next app
    'pantelleria-src/**', // Pantelleria map sources (prep/Blender/three.js build kit), not part of the Next app
    'pantelleria-server/**', // the map's live server (Cloudflare Worker), not part of the Next app
    'lund-src/**', // Lund apartment walkthrough sources (OSM prep + three.js kit), not part of the Next app
    'next-env.d.ts',
    'convex/_generated/**', // written by `npx convex dev` / `npx convex deploy`
  ]),
  {
    rules: {
      // Unused args/vars prefixed with _ are intentional (e.g. destructuring away `content`)
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // Plain Node build scripts — CommonJS is fine here
    files: ['scripts/**/*.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
])
