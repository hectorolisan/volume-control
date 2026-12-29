import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    // inlined data: URLs would be blocked by the manifest CSP
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: { popup: "index.html", offscreen: "offscreen.html", background: "src/background.ts" },
      // the manifest needs a fixed name for the service worker
      output: { entryFileNames: ({ name }) => (name === "background" ? "[name].js" : "assets/[name]-[hash].js") },
    },
  },
  plugins: [tailwindcss()],
});
