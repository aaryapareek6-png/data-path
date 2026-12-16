import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// BASE_PATH is only needed for GitHub Pages, where the site lives in a sub-folder
// (e.g. BASE_PATH=/data-path/). For Netlify or your own laptop, leave it empty.
const base = process.env.BASE_PATH || '/'

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  optimizeDeps: { exclude: ['pyodide'] },
  worker: { format: 'es' },
})
