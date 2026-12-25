# HANDOFF — Khusanovdev portfolio 3D redesign

Branch: `feature/3d-redesign` (local, NOT pushed, NOT deployed). Reference vibe: premium dark SaaS reel (lime + light ribbons).

## Done (commits on branch)
- P1 foundation + Hero: tokens (#05070A / lime #C6FF3D), Lenis, `RibbonScene` (GPU particle ribbons + bloom), glass Navbar
- P2 `About` (counters) + `TechStack` 3D islands (`TechScene`)
- P3 `Projects` pinned 3D gallery (`ProjectsScene`, `src/data/projects.ts`)
- P4 Experience/Education timelines, Contact CTA + `/api/contact`, Footer, Logo
- P5 SEO (meta, OG image, sitemap, robots, JSON-LD), a11y, perf (Lighthouse mobile 100x4 headless), 404/error, README
- P6 QA fixes (italic descender clip, section glow, short-viewport hint), docs refreshed

## Todo / owner actions
- Set env: `GMAIL_USER`, `GMAIL_APP_PASSWORD` (Google App Password), `NEXT_PUBLIC_SITE_URL` (see `.env.example`); until then form falls back to mailto
- Review in real browser + real GPU (FPS never measured; headless = software WebGL)
- Check uz/kr copy (404/error texts are machine-written), Safari/Firefox, real phone
- Decide: push branch / merge to main / deploy (Vercel or VPS) — nothing done yet
- Optional: add `sourceUrl` to projects; unreferenced `public/projects/ecommerce-*.jpg`

## Gotchas
- Working tree has pre-existing deletions: `public/about.jpg`, `public/profile-portrait.jpg` (not in commits)
- Desktop/mobile tier chosen once at mount; locale change reloads page (3D labels baked into textures)
- `postprocessing` pinned 6.35.5 (three 0.164); don't bump
- Port 3000 = owner's dev server; agents used 3100


## Mobile freeze fix — branch `feature/perf-mobile` (NOT committed/pushed/deployed)
- Done: WebP project images (29 MB → 0.57 MB), perf tiers (`lib/perfTier.ts`), FPS guard, canvas slot (≤1 canvas on phones), lite/minimal CSS, tech sphere on tap, Lenis/gsap only on fine-pointer `full`, PinnedGallery split into its own chunk, OG image text, "Animations" toggle (en/uz/kr).
- Gotcha: originals moved to `assets-src/` (git-ignored; tracked jpgs show as deleted — intended). `public/files/portfolio.pdf` is still 27 MB (download link only; consider compressing).
- Gotcha: `/_next/image` only serves widths in `next.config.js` `deviceSizes`.
- Not verified: real iPhone / Telegram WKWebView / real GPU. Test with `?perf=` and the Telegram UA.
