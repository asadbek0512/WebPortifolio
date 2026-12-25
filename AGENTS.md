# AI Agent Guide — Asadbek Portfolio

Next.js 14 App Router single-page portfolio. Dark (#05070A) + lime (#C6FF3D) glass UI, 3 WebGL scenes (R3F), Lenis + GSAP + framer-motion. Languages: en / uz / kr. Full details: `CLAUDE.md`.

## Map
- `src/app/page.tsx` — section order; `src/app/api/contact/route.ts` — contact API
- `src/components/` — sections + `RibbonScene`, `TechOrbit`, `ProjectsScene`
- `src/data/*` — content (projects, techStack, career, contact)
- `src/lib/*` — `siteConfig`, `locales`, `contactValidation`, `projectsTimeline`
- `src/hooks/*` — `useMediaQuery`, `usePageVisible`, `usePrefersReducedMotion`, `useIdleAfterLoad`
- `src/contexts/LanguageContext.tsx` — `useLanguage().t('key.path')`
- `public/locales/{en,uz,kr}/common.json` — all text

## Rules
- TypeScript strict, no `any`, async/await, no magic numbers
- Files camelCase, components PascalCase, Tailwind + `globals.css` tokens (`.glass`, `--accent`)
- New UI string → add the key to all 3 locale files
- Locale change reloads the page (scenes bake labels into textures) — don't try to hot-swap
- WebGL: lazy mount (`dynamic ssr:false`), desktop/mobile tier at mount, pause offscreen/hidden tab, error boundary + static fallback, honour reduced motion
- Contact API: Gmail SMTP (`src/lib/contactMailer.ts`) via `GMAIL_USER`/`GMAIL_APP_PASSWORD`; missing → 503 → mailto fallback; keep rate limit + honeypot
- Never read/write `.env*` or `PROJECT_DOC.env`; no push/deploy

## Check
`npm run lint && npm run build` (no tests). Visually verify scenes in browser on desktop + mobile width.

## Gotchas
- Scene code is large; change constants, not structure, unless asked
- `kr` = Korean (`ko` in `<html lang>`)
- Rate limiter is in-memory (single instance)
