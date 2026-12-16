// Smart (forgiving) checking of printed output.
//
// Accepted without fuss:
//   - punctuation and spaces:  "Total: 10.5 euros."  =  "Total 10.5 euros"
//   - number formats:          10.5 = 10.50,  850 = 850.0,  2.7777 ≈ 2.78
//   - curly phone quotes:      ‘Ana’ = 'Ana'
//   - a label in front:        "avg = 13.4"  for  "13.4"
//   - capital letters only:    "total: 10.5 Euros" (accepted, with a friendly tip)
// Still wrong (with a hint saying what's missing / extra):
//   - different words or numbers, missing parts, a different number of lines.

export const fixQuotes = (s) => String(s ?? '').replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"')

const TOKEN = /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?|[\p{L}\p{N}_]+|[[\](){}<>+\-*/%#@&|^~£€$]/giu
const isNum = (t) => /^-?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(t)

function tokens(line) {
  return fixQuotes(line).match(TOKEN) || []
}

function decimalsOf(t) {
  const m = t.match(/\.(\d+)$/)
  return m ? m[1].length : 0
}

// Returns 'same' | 'round' | 'case' | null
function tokenEq(got, exp) {
  if (got === exp) return 'same'
  if (isNum(got) && isNum(exp)) {
    const a = Number(got)
    const b = Number(exp)
    if (Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))) return 'same' // 10.5 vs 10.50, 850 vs 850.0
    const d = decimalsOf(exp)
    if (d > 0 && decimalsOf(got) > d && Number(a.toFixed(d)) === b) return 'round' // 2.7777 vs 2.78
    return null
  }
  if (got.toLowerCase() === exp.toLowerCase()) return 'case'
  return null
}

const RANK = { same: 0, round: 1, case: 2, label: 3 }
const worst = (a, b) => (RANK[a] >= RANK[b] ? a : b)

function listEq(g, e) {
  if (g.length !== e.length) return null
  let res = 'same'
  for (let i = 0; i < e.length; i++) {
    const r = tokenEq(g[i], e[i])
    if (!r) return null
    res = worst(res, r)
  }
  return res
}

function lineEq(rawGot, g, e) {
  const r = listEq(g, e)
  if (r) return r
  // "avg = 13.4" or "Total: 27" when only "13.4" / "27" was expected
  // The label is everything before the first ":" or "="; it may hold words only.
  const m = fixQuotes(rawGot).match(/^([^:=]*)[:=](.*)$/)
  if (m && g.length > e.length) {
    const label = tokens(m[1])
    const tail = listEq(tokens(m[2]), e)
    if (tail && label.length > 0 && label.every((t) => !isNum(t))) return worst(tail, 'label')
  }
  return null
}

const linesOf = (s) =>
  fixQuotes(s)
    .replace(/\r/g, '')
    .split('\n')
    .map((raw) => ({ raw, t: tokens(raw) }))
    .filter((l) => l.t.length > 0)

const NOTES = {
  en: {
    round: 'Accepted! (The expected answer was rounded a bit more.)',
    case: 'Accepted! Small tip: capital letters were different. Python sees "A" and "a" as different letters.',
    label: 'Accepted! You added a label to your output, that is fine.',
    punct: 'Accepted! Small differences in punctuation or spaces were ignored.',
  },
  hi: {
    round: 'Accept kiya! (Expected answer thoda aur round kiya hua tha.)',
    case: 'Accept kiya! Chhota tip: capital letters alag the. Python "A" aur "a" ko alag maanta hai.',
    label: 'Accept kiya! Tumne output mein label joda, koi baat nahi.',
    punct: 'Accept kiya! Punctuation ya spaces ke chhote farak ignore kiye.',
  },
}

const exactNorm = (s) =>
  String(s ?? '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '')

// Compare what the user printed with what was expected.
// Returns { ok, exact, note, hint }
export function compareOutput(got, expected, lang = 'en') {
  const hi = lang === 'hi'
  const N = NOTES[lang] || NOTES.en
  if (exactNorm(got) === exactNorm(expected)) return { ok: true, exact: true }

  const G = linesOf(got)
  const E = linesOf(expected)
  if (G.length === E.length && E.length > 0) {
    let res = 'same'
    let fine = true
    for (let i = 0; i < E.length; i++) {
      const r = lineEq(G[i].raw, G[i].t, E[i].t)
      if (!r) {
        fine = false
        break
      }
      res = worst(res, r)
    }
    if (fine) return { ok: true, exact: false, note: res === 'same' ? N.punct : N[res] }
  }

  // Not accepted: explain what's different, as simply as possible.
  const g = G.flatMap((l) => l.t)
  const e = E.flatMap((l) => l.t)
  if (listEq(g, e)) {
    return {
      ok: false,
      hint: hi
        ? `Sahi words aur numbers, par lines alag hain: ${E.length} line(s) chahiye, tumhare paas ${G.length} hain. print() lines check karo.`
        : `Right words and numbers, but the lines are split differently: it should be ${E.length} line(s), yours has ${G.length}. Check your print() lines.`,
    }
  }
  if (g.length === 0) return { ok: false, hint: hi ? 'Tumhare code ne kuch print nahi kiya. print(...) bhool gaye?' : 'Your code printed nothing. Did you forget print(...)?' }

  // Which expected pieces are missing / which are extra (order ignored here).
  const pool = [...g]
  const missing = []
  for (const t of e) {
    const i = pool.findIndex((x) => tokenEq(x, t))
    if (i >= 0) pool.splice(i, 1)
    else missing.push(t)
  }
  const extra = pool
  const found = e.length - missing.length
  if (found / e.length >= 0.5 && (missing.length || extra.length)) {
    const show = (arr) => arr.slice(0, 5).map((x) => `"${x}"`).join(', ') + (arr.length > 5 ? ' …' : '')
    const parts = []
    if (missing.length) parts.push(hi ? `missing: ${show(missing)}` : `is missing ${show(missing)}`)
    if (extra.length) parts.push(hi ? `extra: ${show(extra)}` : `has extra ${show(extra)}`)
    return { ok: false, hint: hi ? `Kareeb ho! Tumhare output mein ${parts.join('; ')}.` : `Close! Your output ${parts.join(' and ')}.` }
  }
  if (found === e.length) {
    return { ok: false, hint: hi ? 'Sahi pieces hain, par order alag hai.' : 'All the right pieces are there, but in a different order.' }
  }
  return { ok: false }
}

// For "your output should include …" checks.
export function outputIncludes(got, part) {
  const g = tokens(got)
  const p = tokens(part)
  if (p.length === 0) return true
  for (let i = 0; i + p.length <= g.length; i++) {
    let ok = true
    for (let j = 0; j < p.length; j++) {
      if (!tokenEq(g[i + j], p[j])) {
        ok = false
        break
      }
    }
    if (ok) return true
  }
  return false
}
