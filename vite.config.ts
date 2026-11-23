import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'student-manifest.webmanifest',
          'og-image.jpg',
          'robots.txt',
          'sitemap.xml',
        ],
        manifest: {
          id: '/',
          name: 'წმ. ილია მართლის სახელობის სამრევლო სკოლა | ქართული სახლი',
          short_name: 'ილია მართალი',
          description:
            'ვიტორია-გასტეიზის წმ. ილია მართლის სახელობის საკვირაო სკოლა, ბიბლიოთეკა და ასოციაცია „ქართული სახლი“.',
          theme_color: '#8B1E24',
          background_color: '#FBF9F5',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Synchronously switch manifest and iOS app title when loaded directly on /moswavle
      {
        name: 'student-portal-manifest-switch',
        enforce: 'post',
        transformIndexHtml: {
          order: 'post',
          handler(html) {
            const switcherScript =
              '<script>(function(){function s(){try{if(!/^\\/(moswavle|student)(\\/|$)/.test(window.location.pathname))return;var links=document.querySelectorAll(\'link[rel="manifest"]\');if(links.length>0){for(var i=0;i<links.length;i++){if(i===0){links[i].setAttribute(\'href\',\'/student-manifest.webmanifest\');}else{links[i].remove();}}}else{var l=document.createElement(\'link\');l.rel=\'manifest\';l.href=\'/student-manifest.webmanifest\';document.head.appendChild(l);}var a=document.querySelector(\'meta[name="apple-mobile-web-app-title"]\');if(a){a.setAttribute(\'content\',\'პორტალი\');}document.title=\'მოსწავლის პორტალი | ილია მართლის სკოლა\';}catch(e){}}s();if(document.readyState===\'loading\'){document.addEventListener(\'DOMContentLoaded\',s);}})();</script></head>';
            return html.includes('</head>') ? html.replace('</head>', switcherScript) : html;
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
