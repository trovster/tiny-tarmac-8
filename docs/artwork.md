# Tiny Tarmac 8 artwork

The tagline is **Herd mentality.** and the brand background is `#26341f` (the page, splash and theme colour). The icons are on `#26272d`, as in every Tiny Tarmac: only the number changes.

```sh
npm run artwork      # needs Chrome or Playwright's headless Chromium (CHROME_BIN to point elsewhere), and Pillow for the launch images
```

- **Logo:** `public/assets/ui/logo.webp`, drawn from `src/ui/logo.ts`. The splash in `index.html` shows it with a loading bar under it; if the shape changes, update its `aspect-ratio`.
- **App icons:** `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`: the truck with the 8 on its back, square and full-bleed (iOS and Android round the corners themselves).
- **Social card:** `public/assets/img/og-image.jpg` (1200 × 630). Only the logo on the brand colour until the game exists; then replace step 3 of `scripts/brand.mjs` with a capture of the running game, as Tiny Tarmac 3's `scripts/artwork.mjs` does.
- **iOS launch images:** `scripts/startup-images.py`. Not committed: the deploy workflow makes them before the build.
