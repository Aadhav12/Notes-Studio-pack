import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
  build: { target: "chrome120", outDir: "dist" },
  worker: { format: "es" },
  // harfbuzzjs finds its .wasm next to its own file, which pre-bundling would move.
  optimizeDeps: { exclude: ["harfbuzzjs"] },
});
