/*
 * APGRD MedEIA web application, for search, browsing and analysis of video recordings and their TEI transcriptions
 * Copyright (C) 2026 APGRD
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 *
 *
 */
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import { resolve } from 'node:path'
import Components from 'unplugin-vue-components/vite';
import {PrimeVueResolver} from '@primevue/auto-import-resolver';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: mode === 'development' ? '/' : '/medeia-dist/',

    plugins: [
      vue({
        template: {
          compilerOptions: {
            isCustomElement: (tag) => tag.startsWith('media-'),
          },
        },
      }),
      Components({
        resolvers: [PrimeVueResolver()],
      }),
    ],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        'vidstack/player/styles': fileURLToPath(new URL('./node_modules/vidstack/player/styles', import.meta.url)),
      }
    },

    server: {
      port: 5174,
      strictPort: true,
      cors: true,
      origin: 'http://localhost:5174',
      proxy: {
        '/api': {
          target: env.VITE_API_BASE_URL || 'http://localhost:3000',
          changeOrigin: true,
        },
        '/media': {
          target: env.VITE_API_BASE_URL || 'http://localhost:3000',
          changeOrigin: true,
        },
        '/wise-api': {
          target: env.VITE_WISE_API_TARGET,
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/wise-api/, env.VITE_WISE_API_PATH_REWRITE || ''),
          headers: {
            'Authorization': 'Basic ' + Buffer.from(`${env.VITE_WISE_API_USERNAME}:${env.VITE_WISE_API_PASSWORD}`).toString('base64'),
          },
        },
      },
    },

    build: {
      outDir: resolve(__dirname, '../webroot/medeia-dist'),
      emptyOutDir: true,
      manifest: true,
      rollupOptions: {
        input: resolve(__dirname, 'src/main.ts'),
      },
    },
  }
})
