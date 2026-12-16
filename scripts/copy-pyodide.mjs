// Copies the Python engine (Pyodide) files into public/pyodide so the app can load them
// from its own website. Runs automatically before `npm run dev` and `npm run build`.
import fs from 'node:fs'
import path from 'node:path'

const src = path.resolve('node_modules/pyodide')
const dest = path.resolve('public/pyodide')
fs.mkdirSync(dest, { recursive: true })

const wanted = (f) =>
  (f.startsWith('pyodide') && !f.endsWith('.map') && !f.endsWith('.d.ts') && !f.endsWith('.html')) || f === 'python_stdlib.zip'

let n = 0
for (const f of fs.readdirSync(src)) {
  if (!wanted(f)) continue
  fs.copyFileSync(path.join(src, f), path.join(dest, f))
  n++
}
console.log(`copy-pyodide: copied ${n} files to public/pyodide`)
