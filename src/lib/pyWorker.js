// Runs Python in a background "worker" so the page never freezes,
// even if your code has a loop that never ends.
import { loadPyodide, version } from 'pyodide'
import harness from './harness.py?raw'

// Big libraries (numpy, scikit-learn…) aren't shipped with the app.
// They download from Pyodide's official CDN the first time, then the browser caches them.
const CDN = `https://cdn.jsdelivr.net/pyodide/v${version}/full/`

let py = null

async function init() {
  try {
    // BASE_URL is '/' normally, or '/repo-name/' on GitHub Pages.
    const site = new URL(import.meta.env.BASE_URL, self.location.origin)
    py = await loadPyodide({ indexURL: new URL('pyodide/', site).href, packageBaseUrl: CDN })
    py.runPython(harness)
    self.postMessage({ type: 'ready' })
  } catch (e) {
    self.postMessage({ type: 'fail', message: String(e) })
  }
}
const booted = init()

self.onmessage = async (e) => {
  const { id, kind, code, inputs, asserts, files } = e.data
  await booted
  if (kind === 'prepare') {
    // download the libraries this code imports, then import them once so later runs are fast
    try {
      await py.loadPackagesFromImports(code)
      const imports = code
        .split('\n')
        .filter((l) => /^\s*(import|from)\s+(numpy|sklearn|pandas|scipy)\b/.test(l))
        .map((l) => l.trim())
        .join('\n')
      if (imports) py.runPython(imports, { globals: py.toPy({}) })
      self.postMessage({ type: 'prepared', id, ok: true })
    } catch (err) {
      self.postMessage({ type: 'prepared', id, ok: false, message: String(err) })
    }
    return
  }
  try {
    const fn = py.globals.get('run_user_code')
    const out = fn(code, JSON.stringify(inputs || []), JSON.stringify(asserts || []), JSON.stringify(files || {}))
    fn.destroy()
    self.postMessage({ type: 'result', id, result: JSON.parse(out) })
  } catch (err) {
    self.postMessage({
      type: 'result',
      id,
      result: { stdout: '', error: { type: 'InternalError', message: String(err) }, asserts: [] },
    })
  }
}
