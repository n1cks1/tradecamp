import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Домены туннелей tuna (например, xxxx.a.2na.am или xxxx.ru.tuna.am)
const tunaHosts = ['.2na.am', '.tuna.am']

export default defineConfig({
  plugins: [{
    name: 'compact-landing-html',
    apply: 'build',
    transformIndexHtml(html) {
      // Keep the newlines between inline elements. Only trim tag indentation
      // and the standalone developer comments in the two static pages.
      return html.replace(/^[ \t]*<!-- [^\n]*? -->[ \t]*\r?\n/gm, '')
        .replace(/^[ \t]+(?=<)/gm, '')
    },
  }],
  build: {
    // Keep repeated SVG artwork cacheable instead of duplicating it in the HTML.
    assetsInlineLimit: 512,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        about: resolve(import.meta.dirname, 'about.html'),
      },
    },
  },
  server: {
    // IPv4-адрес: tuna подключается к 127.0.0.1, а "localhost" на macOS может быть только ::1
    host: '127.0.0.1',
    // Фиксированный порт, чтобы туннель всегда смотрел туда же
    port: 5173,
    strictPort: true,
    allowedHosts: tunaHosts,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    allowedHosts: tunaHosts,
  },
})
