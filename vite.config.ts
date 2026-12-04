import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// 原型点选脚本 public/overlay-client.js 只在 dev 下注入，构建产物中移除
const OVERLAY = 'overlay-client.js'
const devOnlyOverlay: Plugin[] = [
  {
    name: 'overlay-client:serve',
    apply: 'serve',
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: `/${OVERLAY}` }, injectTo: 'body' }],
  },
  {
    name: 'overlay-client:build',
    apply: 'build',
    writeBundle(options) {
      rmSync(resolve(options.dir ?? 'dist', OVERLAY), { force: true })
    },
  },
]

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    ...devOnlyOverlay,
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      // 构建时由 favicon.svg 生成 PNG 图标，并写入 manifest 与 <head>
      pwaAssets: {
        image: 'public/favicon.svg',
        preset: 'minimal-2023',
        includeHtmlHeadLinks: true,
        overrideManifestIcons: true,
      },
      manifest: {
        name: '前任说',
        short_name: '前任说',
        description: '邀请前任匿名评价自己',
        lang: 'zh-CN',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#ff4d79',
        background_color: '#f2f2f7',
      },
      workbox: {
        // 预缓存全部构建产物（含中文字体分片），首次打开后即可完全离线
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
})
