import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// base: "./" garantiza compatibilidad total tanto en local (npm run dev)
// como en cualquier subruta de GitHub Pages (https://<usuario>.github.io/<repo>/)
export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
