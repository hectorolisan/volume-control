import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    // inlined data: URLs would be blocked by the manifest CSP
    assetsInlineLimit: 0,
  },
  plugins: [tailwindcss()],
});
