# Tiny Tarmac: On the Farm artwork

The tagline is **Herd mentality.** and the brand background is `#26272d` (the page, splash, theme colour and icons), as in every Tiny Tarmac.

```sh
npm run artwork      # needs Chrome or Playwright's headless Chromium (CHROME_BIN to point elsewhere), and Pillow for the launch images
```

- **Logo:** `public/assets/ui/logo.webp`, drawn from `src/ui/logo.ts`. The splash in `index.html` shows it with a loading bar under it; if the shape changes, update its `aspect-ratio`.
- **App icons:** `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`: the loaded truck from the logo, square and full-bleed (iOS and Android round the corners themselves).
- **Social card:** `public/assets/img/og-image.jpg` (1200 × 630). Only the logo on the brand colour until the game exists; then replace step 3 of `scripts/brand.mjs` with a capture of the running game, as Tiny Tarmac: At the Airport's `scripts/artwork.mjs` does.
- **iOS launch images:** `scripts/startup-images.py`. Not committed: the deploy workflow makes them before the build.
