# Dominik Ritz

Source for my [portfolio](https://dominikritz.com/). GitHub Pages serves the redirect in `github-pages-redirect/`.

## Try the spaceflight

Use Node.js 22.12 or newer and pnpm 9. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Astro. Click the satellite or drag the robot, then choose **Start flight**. Scroll or grab an object to take over. You can also use the navigation links to jump straight to the work.

Sound starts off. The site respects reduced motion and supports a still layout when WebGL 2 is unavailable.

## Develop

- `pnpm test` runs the Vitest suite.
- `pnpm build` creates the static site in `dist/`. Run `pnpm preview` to check it locally.
- Edit jobs and contact links in `src/data/` and projects in `src/components/ProjectsSection.astro`.
- The Three.js scene lives in `src/lib/flight/`. `route.ts` maps the document to camera positions. `journey.ts` schedules the guided flight on the same path using GSAP.
- The still frames, Earth data, noise texture and [credits](public/flight/credits.txt) live in `public/flight/`.
