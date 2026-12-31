// Reading and checking typed numbers. No UI here, so scripts can use it too.

// "0,48", "0.48", " .48 ", "48%", "−3" and "3/4" all work.
export function parseNumber(s, ex = {}) {
  let t = String(s ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/[−–]/g, '-')
    .replace(/,/g, '.')
  if (/^[-+]?\d+(\.\d+)?\/\d+(\.\d+)?$/.test(t)) {
    const [a, b] = t.split('/').map(Number)
    return b === 0 ? NaN : a / b
  }
  const pct = t.endsWith('%')
  if (pct) t = t.slice(0, -1)
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN
  const v = parseFloat(t)
  return pct && !ex.percent ? v / 100 : v
}
export const numTol = (ex) => (ex.tolerance != null ? ex.tolerance : 0.01)

// One step of a "by hand" question: tap an option, or type a number.
export function stepOk(s, v) {
  if (s.options) return v === s.answer
  const n = parseNumber(v, s)
  return !Number.isNaN(n) && Math.abs(n - s.answer) <= numTol(s) + 1e-9
}
