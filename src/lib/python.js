// Talks to the Python worker: load it, run code, and check code against hidden tests.
import { compareOutput, fixQuotes, outputIncludes } from './answerMatch.js'

let worker = null
let ready = null
let seq = 0
const pending = new Map()

function start() {
  worker = new Worker(new URL('./pyWorker.js', import.meta.url), { type: 'module' })
  ready = new Promise((resolve, reject) => {
    worker.onmessage = (e) => {
      const m = e.data
      if (m.type === 'ready') resolve()
      else if (m.type === 'fail') reject(new Error(m.message))
      else if (m.type === 'result' || m.type === 'prepared') {
        const p = pending.get(m.id)
        if (p) {
          pending.delete(m.id)
          p(m.type === 'prepared' ? m : m.result)
        }
      }
    }
    worker.onerror = (e) => reject(new Error(e.message || 'Python worker failed'))
  })
  ready.catch(() => {
    worker?.terminate()
    worker = null
    ready = null
  })
}

export function preloadPython() {
  if (!worker) start()
  return ready
}

const TIMEOUT_MS = 6000
const HEAVY_TIMEOUT_MS = 20000 // ML code (training a model) can take a bit longer

// Does this code use the big ML libraries that must be downloaded first?
const HEAVY_RE = /^\s*(import|from)\s+(numpy|sklearn|pandas|scipy)\b/m
export const needsPackages = (code) => HEAVY_RE.test(String(code || ''))

const preparedLibs = new Set()
const libsIn = (code) => [...String(code).matchAll(/^\s*(?:import|from)\s+(numpy|sklearn|pandas|scipy)\b/gm)].map((m) => m[1])

// Downloads (first time only) and imports the ML libraries the code needs.
// Resolves to { ok: true } or { ok: false, message }.
export async function preparePackages(code) {
  const libs = libsIn(code)
  if (libs.every((l) => preparedLibs.has(l))) return { ok: true }
  await preloadPython()
  const id = ++seq
  const res = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      resolve({ ok: false, message: 'Download took too long' })
    }, 240000)
    pending.set(id, (r) => {
      clearTimeout(timer)
      resolve(r)
    })
    worker.postMessage({ id, kind: 'prepare', code: libs.map((l) => `import ${l}`).join('\n') })
  })
  if (res.ok) libs.forEach((l) => preparedLibs.add(l))
  return res
}

export async function runPython(code, { inputs = [], asserts = [], files = {} } = {}) {
  // Phones often type curly quotes ‘ ’ “ ”, which Python can't read.
  code = fixQuotes(code)
  await preloadPython()
  const heavy = needsPackages(code)
  if (heavy) {
    const prep = await preparePackages(code)
    if (!prep.ok) return { stdout: '', error: { type: 'PackageError', message: prep.message || '' }, asserts: [] }
  }
  const id = ++seq
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      worker?.terminate()
      worker = null
      ready = null
      preparedLibs.clear() // the new worker starts without them
      resolve({ stdout: '', error: { type: 'Timeout', message: 'Your code ran for too long.' }, asserts: [] })
    }, heavy ? HEAVY_TIMEOUT_MS : TIMEOUT_MS)
    pending.set(id, (r) => {
      clearTimeout(timer)
      resolve(r)
    })
    worker.postMessage({ id, code, inputs, asserts, files })
  })
}

const FRIENDLY = {
  en: {
    NameError: "Python doesn't know this name. Did you spell it the same way everywhere? Did you forget quotes around text? Or did you use a variable before creating it?",
    SyntaxError: "Python couldn't read this line. Look for a missing bracket ( ), a missing quote \", a missing colon : or a typo.",
    IndentationError: 'The spaces at the start of a line are wrong. Lines inside if / for / while / def need 4 spaces in front.',
    TabError: 'Mixed tabs and spaces at the start of lines. Use 4 spaces.',
    TypeError: "You mixed types that don't go together, like adding text and a number. Try str() or int() to convert.",
    ValueError: 'The value has the right type but the wrong form, like int("hello").',
    ZeroDivisionError: "You divided by zero. Even Python can't do that!",
    IndexError: "You asked for a list position that doesn't exist. Remember: counting starts at 0.",
    KeyError: "That key isn't in the dictionary. Check the spelling (capital letters matter).",
    AttributeError: "This kind of value doesn't have that method. Check the spelling after the dot.",
    FileNotFoundError: "Python can't find that file. Check the file name, including .csv at the end.",
    ModuleNotFoundError: "Python can't find that module. Check the spelling after 'import'.",
    Timeout: 'Your code ran for too long (more than 6 seconds). Maybe a while loop never stops?',
    InternalError: 'Something went wrong inside the Python engine. Try pressing Run again.',
    PackageError: "Couldn't download the ML tools (scikit-learn / numpy). They need internet the first time. Check your connection and press Run again.",
  },
  hi: {
    NameError: 'Python ko yeh naam nahi pata. Kya spelling har jagah same hai? Text ke around quotes bhool gaye? Ya variable banane se pehle use kar liya?',
    SyntaxError: 'Python yeh line padh nahi paaya. Missing bracket ( ), quote ", colon : ya typo dhoondho.',
    IndentationError: 'Line ke shuru mein spaces galat hain. if / for / while / def ke andar wali lines ke aage 4 spaces chahiye.',
    TabError: 'Tabs aur spaces mix ho gaye. Sirf 4 spaces use karo.',
    TypeError: 'Tumne aise types mix kiye jo saath nahi chalte, jaise text + number. str() ya int() try karo.',
    ValueError: 'Value ka type sahi hai par form galat, jaise int("hello").',
    ZeroDivisionError: 'Zero se divide kiya! Python bhi yeh nahi kar sakta.',
    IndexError: 'List mein yeh position hai hi nahi. Yaad rakho: counting 0 se shuru hoti hai.',
    KeyError: 'Yeh key dictionary mein nahi hai. Spelling check karo (capital letters matter karte hain).',
    AttributeError: 'Is value ke paas yeh method nahi hai. Dot ke baad spelling check karo.',
    FileNotFoundError: 'Python ko file nahi mili. File ka naam check karo, .csv ke saath.',
    ModuleNotFoundError: "Python ko module nahi mila. 'import' ke baad spelling check karo.",
    Timeout: 'Code bahut der tak chalta raha (6 second se zyada). Shayad koi while loop kabhi rukta hi nahi?',
    InternalError: 'Python engine mein kuch gadbad hui. Run dobara dabao.',
    PackageError: 'ML tools (scikit-learn / numpy) download nahi ho paaye. Pehli baar internet chahiye. Connection check karke Run dobara dabao.',
  },
}

export function explainError(err, lang = 'en') {
  if (!err) return null
  const table = FRIENDLY[lang] || FRIENDLY.en
  const where = err.line ? (lang === 'hi' ? ` (line ${err.line})` : ` (line ${err.line})`) : ''
  return {
    title: `${err.type}${where}`,
    raw: err.message,
    help: table[err.type] || FRIENDLY.en[err.type] || (lang === 'hi' ? 'Error aaya. Message dhyan se padho.' : 'Something went wrong. Read the message carefully.'),
  }
}

export const normOut = (s) =>
  String(s ?? '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '')

const normCode = (s) => String(s).replace(/\s+/g, ' ').replace(/'/g, '"').toLowerCase()

// Checks code against the exercise's hidden tests.
export async function gradePython(ex, code, lang = 'en') {
  const t = ex.tests || {}
  const asserts = (t.asserts || []).map((a) => a.code)
  const r = await runPython(code, { inputs: ex.inputs, asserts, files: ex.files })
  const fails = []
  let note = null
  if (r.error) {
    const e = explainError(r.error, lang)
    fails.push(`${e.title}: ${e.help}`)
  } else {
    if (t.output != null) {
      // Forgiving check: punctuation, spaces, 10.5 vs 10.50, labels, capitals… (see answerMatch.js)
      const m = compareOutput(r.stdout, t.output, lang)
      if (m.ok) note = m.exact ? null : m.note
      else
        fails.push(
          (lang === 'hi' ? 'Output expected output se match nahi hua.' : "Your output doesn't match the expected output.") + (m.hint ? ' ' + m.hint : ''),
        )
    }
    ;(t.contains || []).forEach((c) => {
      if (!outputIncludes(r.stdout, c.text)) fails.push((lang === 'hi' && c.msg_hi) || c.msg || `Your output should include: ${c.text}`)
    })
    ;(t.asserts || []).forEach((a, i) => {
      if (!r.asserts[i]) fails.push((lang === 'hi' && a.msg_hi) || a.msg)
    })
    ;(t.mustContain || []).forEach((m) => {
      if (!normCode(code).includes(normCode(m.text))) fails.push((lang === 'hi' && m.msg_hi) || m.msg)
    })
  }
  const ok = fails.length === 0
  return { correct: ok, perfect: ok, note: ok ? note : null, fails, stdout: r.stdout, expected: t.output, error: r.error }
}
