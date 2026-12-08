// SPDX-License-Identifier: Apache-2.0
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Static build: relative base so dist/ can be served from any path. The data file (src/data/demo.json) is
// produced by `pnpm demo:data` in the project root from committed fixtures and bundled at build time.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: { target: 'es2022', sourcemap: false },
});
