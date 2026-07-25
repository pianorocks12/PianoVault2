import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function injectServiceWorkerVersion() {
  return {
    name: 'inject-sw-version',
    closeBundle() {
      const distSwPath = path.resolve(__dirname, 'dist/sw.js');
      if (fs.existsSync(distSwPath)) {
        let content = fs.readFileSync(distSwPath, 'utf8');
        const buildVersion = `v-${Date.now()}`;
        content = content.replace(/__BUILD_VERSION__/g, buildVersion);
        fs.writeFileSync(distSwPath, content, 'utf8');
        console.log(`[PWA Build] Injected unique cache version: ${buildVersion}`);
      } else {
        console.warn(`[PWA Build] sw.js not found in dist folder at ${distSwPath}`);
      }
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), injectServiceWorkerVersion()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
