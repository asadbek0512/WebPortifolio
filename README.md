# Asadbek Khusanov — Portfolio

Personal portfolio of Asadbek Khusanov, a full-stack developer based in Seoul, South Korea. A single-page site with a WebGL ribbon hero, a 3D tech-stack scene, a scroll-driven projects gallery, timelines and a contact form that delivers to Gmail. Trilingual: English, Uzbek, Korean.

Live: [khusanovdev.uz](https://khusanovdev.uz)

## Stack

- **Framework:** Next.js 14 (App Router) + TypeScript (strict)
- **Styling:** Tailwind CSS 3 — near-black `#05070A`, lime `#C6FF3D`, glass surfaces, italic-serif accents
- **Motion:** Framer Motion 11, GSAP + ScrollTrigger, Lenis smooth scroll
- **3D:** three.js, React Three Fiber, drei, postprocessing (lazy-loaded, `ssr: false`)
- **i18n:** custom `LanguageContext` (`en`, `kr`, `uz`), JSON in `public/locales`
- **SEO:** metadata API, `opengraph-image`, `robots`, `sitemap`, JSON-LD `Person`

## Scripts

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm start       # production server on :5010
npm run lint    # ESLint (next/core-web-vitals)
npx tsc --noEmit
```

## Environment variables

Copy `.env.example` to `.env.local`.

| Variable | Purpose |
|---|---|
| `GMAIL_USER` | Gmail address that sends contact form mail (server only) |
| `GMAIL_APP_PASSWORD` | Google App Password for that account (server only) |
| `NEXT_PUBLIC_SITE_URL` | Public origin for canonical URL, sitemap, robots, Open Graph. Falls back to `https://khusanovdev.uz` |

Without the Gmail variables the contact form shows an "email me instead" fallback. Never commit `.env*` files.

## Project structure

```
src/
├── app/
│   ├── layout.tsx            # fonts, metadata, viewport, JSON-LD, providers, skip link
│   ├── page.tsx              # section assembly (header/main/footer landmarks)
│   ├── opengraph-image.tsx   # generated 1200x630 social card
│   ├── robots.ts, sitemap.ts
│   ├── not-found.tsx, error.tsx
│   └── api/contact/route.ts  # contact form -> Gmail SMTP (validated, rate limited)
├── components/               # one component per section + 3D scenes (*Scene.tsx)
├── contexts/LanguageContext.tsx
├── data/                     # content: projects, techStack, career, contact
├── hooks/                    # media query, reduced motion, page visibility, idle-after-load
└── lib/                      # siteConfig (SEO facts), locales, validation, timeline math
public/
├── locales/{en,kr,uz}/common.json
├── files/                    # resume.pdf, portfolio.pdf
├── icons/, projects/         # tech icons, project screenshots
```

## Editing content

- **Text / translations:** `public/locales/{en,kr,uz}/common.json`. Keep the three files in sync. English is rendered on the server; other locales load on the client.
- **Projects:** `src/data/projects.ts` (add screenshots to `public/projects/`).
- **Tech stack:** `src/data/techStack.ts` (icons in `public/icons/`).
- **Experience / education:** `src/data/career.ts`.
- **Contact links:** `src/data/contact.ts`.
- **SEO facts (name, links, keywords, site URL):** `src/lib/siteConfig.ts`.

## Accessibility and performance notes

- Skip link, landmarks, single `h1`, lime `:focus-visible` rings, ESC/focus-trap mobile menu, active-section nav highlight.
- `prefers-reduced-motion` disables Lenis, CSS/Framer intros and all WebGL scenes (static fallbacks are used instead).
- WebGL scenes are separate lazy chunks, mount after load/idle, render only while on screen and while the tab is visible, and drop pixel ratio / post-processing when `PerformanceMonitor` reports a slow device.

## Deployment

**Vercel:** import the repo, set the env vars above, deploy. No extra config needed.

**VPS (current setup):**

```bash
npm install && npm run build
pm2 start "npm run start" --name=PORTFOLIO   # serves on :5010
```

Nginx proxies the domain to `127.0.0.1:5010` with SSL (Let's Encrypt). `deploy.sh` automates pull, install, build and start. The contact API route needs a Node runtime, so static export (`next export`) is not supported.
