import { defineConfig } from "astro/config";

import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site: "https://dominikritz.com",
  redirects: {
    "/resume": "/resume.pdf",
  },
  integrations: [svelte()],
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Cache the renderer and the math/geometry core independently from
      // scenes, which change more often than the underlying Three.js library.
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: "three-core", priority: 2, test: /three[\/]build[\/]three\.core\.js/ },
              { name: "three-webgl", test: /three[\/]build[\/]three\.module\.js/ },
            ],
          },
        },
      },
    },
  },
});
