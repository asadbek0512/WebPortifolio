# Asadbek Portfolio

Single-page portfolio (Seoul, South Korea). WebGL ribbon hero, 3D tech stack, scroll-driven projects gallery, timelines, contact form → Telegram. Trilingual: en / uz / kr. Live: khusanovdev.uz.

## Stack
- Next.js 14.2 (App Router) + TypeScript (strict) + Tailwind 3.4
- 3D: three + @react-three/fiber + drei + postprocessing
- Motion: framer-motion 11, gsap + ScrollTrigger, Lenis (smooth scroll)
- Fonts (next/font in `layout.tsx`): Inter Tight (`--font-sans`), Instrument Serif italic (`--font-serif`), Space Mono (`--font-space-mono`)
- Deploy: VPS + pm2 (`deploy.sh`, `npm run start` → port 5010)

## Design language
- Near-black `#05070A`, ink `#F2F5F0`, lime accent `#C6FF3D` (dim `#9BCC2E`), teal `#2DE0C4`
- Tokens: CSS vars in `src/app/globals.css`, colors/fonts in `tailwind.config.js`
- Glass utilities: `.glass`, `.glass-strong` (globals.css). Serif italic = accent words in headings.

## Architecture
- `src/app/` — `layout.tsx` (fonts, metadata), `page.tsx` (section order), `api/contact/route.ts`, `opengraph-image.tsx`, `robots.ts`, `sitemap.ts`, `error.tsx`, `not-found.tsx`, `globals.css`
- `src/components/` — sections: Hero, About, TechStack, Projects, Experience, Education, Contact, Footer, Navbar; scenes: RibbonScene, TechScene, ProjectsScene; helpers: SmoothScroll, Providers, JsonLd, Timeline, StatusPage, LanguageSwitcher, Logo, SkipLink
- `src/data/` — content: `projects.ts`, `techStack.ts`, `career.ts`, `contact.ts`
- `src/lib/` — `siteConfig.ts` (SEO facts, SITE_URL), `locales.ts`, `contactValidation.ts`, `projectsTimeline.ts` (scroll → active project math)
- `src/hooks/` — `useMediaQuery`, `usePageVisible`, `usePrefersReducedMotion`, `useIdleAfterLoad`
- `src/contexts/LanguageContext.tsx` — `useLanguage()` → `t('a.b.c')`, `locale`, `setLocale`
- `public/` — `locales/{en,uz,kr}/common.json`, `projects/*.jpg`, `files/{resume,portfolio}.pdf`, `icons/`

## i18n
- Keys live in `public/locales/<locale>/common.json`; all 3 files must have the same keys.
- Locale stored in localStorage `locale`. `kr` = Korean (`<html lang="ko">`, see `HTML_LANG` in `locales.ts`).
- Changing locale does `window.location.reload()` — scenes bake translated labels into WebGL textures.

## WebGL scenes
RibbonScene (Hero), TechScene (TechStack), ProjectsScene (Projects). Shared patterns:
- Loaded via `next/dynamic({ ssr: false })`; mounted lazily (`useIdleAfterLoad`, `useInView` near viewport)
- Desktop/mobile tier decided at mount (media query), not live-resized; mobile = fewer particles, lower DPR
- `frameloop` = `'never'` when offscreen (IntersectionObserver) or tab hidden (`usePageVisible`)
- Error boundary + WebGL probe + `webglcontextlost` → static fallback (TechStack `grid`, Projects `stack`)
- TechStack: scene only on desktop + no reduced motion, else `grid`. Projects: pinned scene only on desktop + no reduced motion, else `stack`. Ribbon hero also runs on mobile (lighter tier).

## Contact API (`/api/contact`)
- POST `{name, email, message, website}`; validation in `lib/contactValidation.ts`
- Env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (`.env.local`, see `.env.example`); `NEXT_PUBLIC_SITE_URL` optional
- Missing env → 503 → UI shows `mailto:` fallback. Telegram failure → 502.
- Rate limit: 5 req/hour per IP (in-memory, resets on restart). Honeypot field `website` → fake `{ok:true}`. Body >10k chars → 413.

## Editing content
- Projects: `src/data/projects.ts` + screenshots in `public/projects/` + translations in locale JSON
- Tech: `src/data/techStack.ts`; jobs/education: `src/data/career.ts`; links: `src/data/contact.ts`
- Texts: locale JSON (all 3). SEO/site name/url: `src/lib/siteConfig.ts`.

## Scripts
`npm run dev` · `npm run build` · `npm run start` (port 5010) · `npm run lint`. No test suite.

## Rules / gotchas
- TS strict, no `any`, no magic numbers (named constants), files camelCase, components PascalCase
- Never commit `.env*` (only `.env.example`); `PROJECT_DOC.env` is private — don't read/print
- Scenes are heavy: keep new WebGL work behind the patterns above (lazy, pause, fallback)
- Adding a visible string → add key to all 3 locale files
- Commits in English (`feat: ...`), branch `feature/x`
