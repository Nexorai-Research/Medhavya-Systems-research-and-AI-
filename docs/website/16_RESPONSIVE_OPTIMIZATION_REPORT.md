# Responsive and performance optimization report

Branch: `feat/mobile-responsive-optimization` (from `main` at `e4072a7`). Date: 29 December 2026.

## Project analysis

Next.js 16 App Router, React 19, Tailwind CSS v4, TypeScript, Payload CMS. The site was already mobile-first:
the baseline audit found no horizontal page overflow. The work is therefore targeted fixes, not a rebuild.
Audited: 57 URLs (all public route types, every product, category, industry, service and article page, plus 404).
No dependencies were added and nothing was downloaded.

## Findings and fixes

| Area | Issue found | Fix |
|---|---|---|
| Forms | 14px fields made iOS Safari zoom on focus | 16px on touch screens |
| Contact (320px) | Cards and form ran past the screen edge | `min-w-0` on grid children, long email wraps |
| Mobile menu | Stayed open on same-page links; could leave scroll locked; focus not managed | Closes on any link, releases at `xl`, page behind is `inert`, Escape returns focus |
| Comparison tables | Row labels scrolled out of view | Sticky first column and swipe hint |
| Touch targets | Many links and buttons below 44px | Touch-only padding and heights |
| Photos | Phones downloaded 1920px JPEGs | 750px and 1280px WebP variants (`scripts/optimize-images.mjs`) |
| Favicon and logo art | 215 KB icon on every page, 721 KB particle logo source | 48 KB and 95 KB |
| Video heroes | Nothing to show until the clip arrived | First-frame posters (`scripts/extract-video-posters.mjs`) |
| Layout shift | Up to about 0.9 from hero glows and the contact "plane" animation | Glows pinned from the top; plane moved with transforms |
| Phone rendering | 3D scenes and particle logo redrew constantly | See "Visible changes on phones" |
| Off-screen animation | Loops kept running out of view | Paused through `data-offscreen` |
| SEO | Most pages had no `og:image`; one heading level skipped; four very short descriptions | Fixed in `lib/seo.ts` and the catalogue |
| CMS sign-in | 12px fields, 16-37px controls on phones | 16px fields, 44px controls (`(payload)/custom.css`) |
| CMS signed-in screens | Edit forms had 12px fields; icon buttons and table links 16-22px | 16px fields; controls raised to the 24px AA minimum |
| Short links | "Home", "Terms" under 44px wide | Wider touch area (`.tap-wide`), no visual change |
| Lint | `npm run lint` ran out of memory | Build output folders ignored |

### Visible changes on phones (touch screens)

- 3D scenes keep their depth and layout but no longer sway or float.
- The particle logo uses fewer particles without glow, and stops once the logo has formed. A tap replays it.
- Mouse-driven desktop behaviour is unchanged.

## Test results

| Check | Result |
|---|---|
| Type check, lint (whole repository) | Passed |
| Unit and integration | 76 of 76 passed |
| Production build | Passed |
| Playwright end-to-end, Chromium desktop and Pixel 7 profiles, including axe | 106 passed, 12 skipped by design, 0 failed |
| Same suite on installed Microsoft Edge and Google Chrome | 209 passed, 24 skipped, 3 failed with 2 parallel workers; all 3 passed when re-run one at a time |
| Layout audit, 320 to 2560px (854 checks) | No horizontal overflow, nothing off screen, no broken images |
| SEO script over 57 pages | No broken links; one title is 66 characters |
| CMS sign-in and forgot-password at 320, 390, 768px | Fit, 16px fields, 44px controls |
| 22 signed-in CMS screens at 320, 390, 768px (temporary local user, removed afterwards) | No overflow, errors or zooming fields |

The Edge and Chrome run was made before the last three small edits (link padding, mockup text size, admin CSS).

### Performance (lab, installed Chrome, phone emulation)

| | Before | After |
|---|---|---|
| `/industries` transfer | 1699 KB | 772 KB |
| `/resources` transfer | 1712 KB | 817 KB |
| `/contact` transfer | 785 KB | 529 KB |
| `/request-demo` transfer | 760 KB | 479 KB |
| Worst layout shift (CLS) on the 10 measured pages | about 0.9 | 0.011 |

The final run (fast profile: 9 Mbps, 4x CPU) showed LCP of 0.8 to 2.3 seconds on those 10 pages. Loading times and
blocking time varied widely between runs on this machine, so they are not compared before and after.

## Overlap and cut-text pass

A later pass checked component-on-component overlap, cut-off text and squeezed controls, which the earlier overflow-only audit did not cover.

- Below 1152px the card deck, category, product and shield visuals are flat layouts. The layer stack, industry mosaic and contact cards stay 3D at every width and are scaled to fit (see below).
- Fixed: footer logo over the Products column and clipped watermark at 1024px; truncated text in the home hero, product mockup and ecosystem cards; squeezed number and icon badges; two-line CTA buttons at 1024px; narrow delivery-process cards on tablets; a desktop dropdown running past the bottom of short screens.
- Checks: scripted overlap, cut-text and wrapped-button scans on 60 pages, plus screenshot review at phone, tablet and laptop widths. The overlap scan still reports the stretched card links on /resources, rotated 3D labels and the home ecosystem caption; these were judged false positives.
- Results after the changes: typecheck and lint pass, unit 76/76, e2e 106 passed and 12 skipped, no horizontal overflow at 320, 360, 768, 1024 and 1366px.
- The Edge and Chrome suite was run after this pass (208 passed, 4 failed, 24 skipped; the 4 passed on rerun). It was not re-run after the changes below.

## Follow-up changes

- Layer stack, industry mosaic and contact cards: original 3D restored, scaled to the available width. The layer stack and contact cards no longer disappear after a few seconds on photo or video heroes.
- Home phone spotlight: the progress bars switch the product; only the product row and its arrow open the product page.
- The full desktop menu now starts at 1152px (was 1280px). Edge at 100% zoom on a 150%-scaled 1920px screen gives about 1272px and was showing the phone menu.
- Checks after these changes: typecheck and lint pass, unit 76/76, e2e 106 passed and 12 skipped; menu checked in Edge and Chrome from 1152 to 1366px.

## Not verified or remaining

- No real iPhone, iPad or Android device, and no Safari or Firefox: neither is installed here.
- Lighthouse is not installed, so there is no Lighthouse score. Field Core Web Vitals need the deployed site.
- Videos were not re-encoded (no suitable encoder installed).
- CMS screens were opened and measured, not exercised (nothing was saved or deleted). A few plain text links there
  remain 20px tall, and controls are 24px rather than 44px to keep the dense layout.
- The "SYSTEMS" wordmark stays at about 11px, and one-line previews in illustrations are still truncated.
- The site is not indexable locally (`SITE_INDEXABLE` is off), which is expected.
