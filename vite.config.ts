import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The site is served from https://bruh1244.github.io/trade-journal/
export default defineConfig({
  base: '/trade-journal/',
  plugins: [react(), tailwindcss()],
})
