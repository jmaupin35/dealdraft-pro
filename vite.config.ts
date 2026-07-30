import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig({
  server: { port: 3010 },
  preview: { port: 3010 },
  build: { sourcemap: true },
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // Entry paths are resolved relative to srcDirectory (default "src"), so this must NOT
    // repeat the "src/" prefix — "./src/server.ts" here resolves to the nonexistent
    // src/src/server.ts and silently falls back to the framework's default entry.
    tanstackStart({ server: { entry: "./server.ts" } }),
    viteReact(),
    tailwindcss(),
    // Set a `preset` here to target a specific host, e.g. nitro({ preset: "cloudflare-module" }).
    nitro(),
  ],
  resolve: {
    dedupe: ["react", "react-dom"],
  },
});
