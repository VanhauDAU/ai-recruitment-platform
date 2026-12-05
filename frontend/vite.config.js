import path from 'node:path'
import { paraglideVitePlugin } from '@inlang/paraglide-js'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { visualizer } from 'rollup-plugin-visualizer'

const isCI = Boolean(process.env.CI)

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const setting = (name, fallback = '') => process.env[name] || env[name] || fallback
  const apiProxyTarget = setting('API_PROXY_TARGET', 'http://127.0.0.1:8000')
  const analyze = setting('ANALYZE')

  return {
    plugins: [
      paraglideVitePlugin({
        project: './project.inlang',
        outdir: './src/shared/config/i18n/paraglide',
        strategy: ['localStorage', 'baseLocale'],
        localStorageKey: 'procv_lang',
        emitReadme: false,
      }),
      react(),
      tailwindcss(),
      analyze
        && visualizer(analyze === 'json'
          ? { filename: 'dist/stats.json', template: 'raw-data', gzipSize: true }
          : { filename: 'dist/stats.html', gzipSize: true, template: 'treemap' }),
    ],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, 'src') },
    },
    server: {
      port: Number(setting('PORT')) || 5173,
      allowedHosts: ['frontend'],
      warmup: {
        clientFiles: ['./src/main.jsx', './src/app/layouts/MainLayout.jsx', './src/pages/main/home/Home.jsx'],
      },
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: false,
        },
        '/media': {
          target: apiProxyTarget,
          changeOrigin: false,
        },
        '/ws': {
          target: apiProxyTarget,
          changeOrigin: false,
          ws: true,
        },
        '^/r/[A-Za-z0-9]+(/[A-Za-z0-9_-]+)?$': {
          target: apiProxyTarget,
          changeOrigin: false,
        },
      },
    },
    build: {
      manifest: true,
      rollupOptions: {
        treeshake: {
          moduleSideEffects: [
            { test: /[\\/]src[\\/](features|entities|widgets)[\\/].*[\\/]index\.js$/, sideEffects: false },
            { test: /[\\/]src[\\/]shared[\\/]ui[\\/](core|layout)[\\/]index\.js$/, sideEffects: false },
          ],
        },
        input: {
          main: path.resolve(import.meta.dirname, 'index.html'),
          'cv-print': path.resolve(import.meta.dirname, 'cv-print.html'),
        },
        output: {
          // Worker ES module của pdfjs (.mjs) xuất thành .js: Nginx trả đúng MIME không cần
          // mime.types riêng, và đổi URL bỏ bản cache immutable cũ bị nosniff chặn.
          assetFileNames: ({ names }) => (names?.[0]?.endsWith('.mjs')
            ? 'assets/[name]-[hash].js'
            : 'assets/[name]-[hash][extname]'),
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
                priority: 3,
              },
              {
                name: 'vendor',
                test: /[\\/]node_modules[\\/]/,
                tags: ['$initial'],
                priority: 2,
              },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      environmentOptions: {
        jsdom: { url: 'http://localhost/' },
      },
      setupFiles: './src/test/setup.js',
      testTimeout: isCI ? 10_000 : 5_000,
      css: false,
      exclude: ['tests/e2e/**', 'tests/visual/**', 'node_modules/**', 'dist/**'],
      coverage: {
        provider: 'v8',
        reporter: isCI
          ? ['text-summary', 'json-summary']
          : ['text', 'html', 'lcov', 'json-summary'],
        include: ['src/**/*.{js,jsx}'],
        exclude: [
          '**/*.test.{js,jsx}',
          'src/**/tests/**',
          'src/test/**',
          'src/main.jsx',
          'src/App.jsx',
          'src/shared/config/i18n/paraglide/**',
          'src/**/index.js',
        ],
        thresholds: {
          statements: 60,
          branches: 57,
          functions: 54,
          lines: 62,
        },
      },
    },
  }
})
