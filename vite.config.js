import { defineConfig } from 'vite'

// Домены туннелей tuna (например, xxxx.a.2na.am или xxxx.ru.tuna.am)
const tunaHosts = ['.2na.am', '.tuna.am']

export default defineConfig({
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
