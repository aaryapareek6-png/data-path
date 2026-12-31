// Quality check for all lesson content. Run with:  npm run verify
//  - every code answer runs and passes its own tests (and the starter code does NOT pass)
//  - every "predict the output" answer matches what Python really prints
//  - every SQL answer runs on the shop database and returns rows
//  - every Learn card has at most 3 sentences
//  - hints and Hinglish are present
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import initSqlJs from 'sql.js'

import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const unitDir = path.join(root, 'src/content/units')
const seed = fs.readFileSync(path.join(root, 'src/content/db/shop.sql'), 'utf8')
const only = process.argv.slice(2).find((a) => !a.startsWith('--'))

const errors = []
const warnings = []
const err = (where, msg) => errors.push(`❌ ${where}: ${msg}`)
const warn = (where, msg) => warnings.push(`⚠️  ${where}: ${msg}`)

const normOut = (s) =>
  String(s ?? '')
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '')
const normCode = (s) => String(s).replace(/\s+/g, ' ').replace(/'/g, '"').toLowerCase()

function sentences(text) {
  const plain = String(text).replace(/`[^`]*`/g, 'X').replace(/"[^"]*"/g, 'X').replace(/\b(e\.g|i\.e|etc)\./g, 'X')
  return plain.split(/[.!?]+(?:\s|$)/).filter((s) => s.trim().length > 0).length
}

// ---------- collect jobs ----------
const pyJobs = [] // { code, inputs, asserts, files, onResult(r) }
const SQL = await initSqlJs()
function runSql(q, checkQuery) {
  const db = new SQL.Database()
  try {
    db.exec(seed)
    let res = db.exec(q)
    if (checkQuery) res = db.exec(checkQuery)
    const last = res[res.length - 1]
    return { result: last ? { columns: last.columns, values: last.values } : { columns: [], values: [] } }
  } catch (e) {
    return { error: String(e.message || e) }
  } finally {
    db.close()
  }
}
const sameTable = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Turns a SQL result into text shaped like the answer option:
// "3 rows" → row count; one cell → its value; one column → values on separate lines.
function describeSql(res, option) {
  const fmt = (v) => (typeof v === 'number' && Number.isInteger(v) ? String(v) : String(v))
  if (/^\d+ rows?$/.test(String(option))) return `${res.values.length} row${res.values.length === 1 ? '' : 's'}`
  if (res.values.length === 1 && res.columns.length === 1) return normOut(fmt(res.values[0][0]))
  if (res.columns.length === 1) return normOut(res.values.map((r) => fmt(r[0])).join('\n'))
  return normOut(res.values.map((r) => r.map(fmt).join(', ')).join('\n'))
}

function checkTextFields(where, ex) {
  for (const f of ['question', 'explain', 'simpler', 'intro']) {
    if (ex[f] != null && ex[f + '_hi'] == null) warn(where, `missing ${f}_hi (Hinglish)`)
  }
  if (!ex.explain) warn(where, 'missing explain')
  if (!ex.hints || ex.hints.length < 1) warn(where, 'missing hints')
  else if (!ex.hints_hi || ex.hints_hi.length !== ex.hints.length) warn(where, 'hints_hi missing or different length')
}

function checkExercise(where, ex, lang) {
  checkTextFields(where, ex)
  const isSql = lang === 'sql'
  switch (ex.type) {
    case 'mcq':
      if (!(ex.answer >= 0 && ex.answer < ex.options.length)) err(where, 'answer index out of range')
      if (new Set(ex.options).size !== ex.options.length) err(where, 'duplicate options')
      if (ex.checkSql) {
        // a data question: the SQL must give exactly the answer option
        const r = runSql(ex.checkSql)
        if (r.error) err(where, 'checkSql error: ' + r.error)
        else {
          const got = describeSql(r.result, ex.options[ex.answer])
          if (got !== normOut(ex.options[ex.answer])) err(where, `data says ${JSON.stringify(got)} but answer is ${JSON.stringify(ex.options[ex.answer])}`)
        }
      }
      break
    case 'predict':
      if (!(ex.answer >= 0 && ex.answer < ex.options.length)) err(where, 'answer index out of range')
      if (new Set(ex.options).size !== ex.options.length) err(where, 'duplicate options')
      if (isSql) {
        const r = runSql(ex.code)
        if (r.error) err(where, 'SQL error: ' + r.error)
        else {
          const got = describeSql(r.result, ex.options[ex.answer])
          if (got !== normOut(ex.options[ex.answer])) err(where, `real result is ${JSON.stringify(got)} but answer is ${JSON.stringify(ex.options[ex.answer])}`)
          ex.options.forEach((o, i) => {
            if (i !== ex.answer && describeSql(r.result, o) === normOut(o)) err(where, `option ${i} also matches the real result`)
          })
        }
      } else
        pyJobs.push({
          code: ex.code,
          inputs: ex.inputs,
          files: ex.files,
          onResult: (r) => {
            if (r.error && ex.options[ex.answer] !== 'Error') err(where, `code raised ${r.error.type}: ${r.error.message}`)
            else if (!r.error && normOut(r.stdout) !== normOut(ex.options[ex.answer])) err(where, `prints ${JSON.stringify(r.stdout)} but answer is ${JSON.stringify(ex.options[ex.answer])}`)
            // no other option may also be correct
            ex.options.forEach((o, i) => {
              if (i !== ex.answer && !r.error && normOut(o) === normOut(r.stdout)) err(where, `option ${i} is also correct`)
            })
          },
        })
      break
    case 'fill': {
      const blanks = ex.code.split('___').length - 1
      if (blanks !== ex.answers.length) err(where, `${blanks} blanks but ${ex.answers.length} answers`)
      const pool = [...ex.options]
      for (const a of ex.answers) {
        const i = pool.indexOf(a)
        if (i < 0) err(where, `answer "${a}" not available in options`)
        else pool.splice(i, 1)
      }
      let k = 0
      const code = ex.code.replace(/___/g, () => ex.answers[k++])
      runFull(where, code, ex, isSql)
      break
    }
    case 'arrange':
      if (new Set(ex.lines).size !== ex.lines.length) err(where, 'duplicate lines (ambiguous)')
      runFull(where, ex.lines.join('\n'), ex, isSql)
      break
    case 'bug': {
      if (!(ex.bugLine >= 0 && ex.bugLine < ex.lines.length)) err(where, 'bugLine out of range')
      if (!(ex.fixAnswer >= 0 && ex.fixAnswer < ex.fixOptions.length)) err(where, 'fixAnswer out of range')
      const fixed = [...ex.lines]
      // keep the indentation of the buggy line
      const indent = fixed[ex.bugLine].match(/^\s*/)[0]
      fixed[ex.bugLine] = indent + ex.fixOptions[ex.fixAnswer].trimStart()
      runFull(where, fixed.join('\n'), ex, isSql)
      break
    }
    case 'match':
      if (new Set(ex.pairs.map((p) => p[1])).size !== ex.pairs.length) err(where, 'duplicate right side')
      if (new Set(ex.pairs.map((p) => p[0])).size !== ex.pairs.length) err(where, 'duplicate left side')
      break
    case 'number': {
      // A "Calculate it" question: its `calc` Python must print the same number as `answer`.
      if (typeof ex.answer !== 'number') err(where, 'number exercise needs a numeric answer')
      if (!ex.calc) err(where, 'number exercise needs a `calc` (Python that prints the answer)')
      else {
        const tol = ex.tolerance != null ? ex.tolerance : 0.01
        pyJobs.push({
          code: ex.calc,
          onResult: (r) => {
            const got = parseFloat(r.stdout)
            if (r.error) err(where, `calc raises ${r.error.type}: ${r.error.message}`)
            else if (!(Math.abs(got - ex.answer) <= tol)) err(where, `calc prints ${got} but answer is ${ex.answer} (tolerance ${tol})`)
            // the rounding the learner is asked for must still land inside the tolerance
            else if (ex.decimals != null && !(Math.abs(+got.toFixed(ex.decimals) - ex.answer) <= tol)) err(where, `rounded to ${ex.decimals} decimals gives ${got.toFixed(ex.decimals)}, outside tolerance`)
          },
        })
      }
      break
    }
    case 'code': {
      const t = ex.tests || {}
      if (t.output == null && !(t.asserts || []).length && !(t.contains || []).length) err(where, 'code exercise has no tests')
      const job = (code, expectPass, label) =>
        pyJobs.push({
          code,
          inputs: ex.inputs,
          files: ex.files,
          asserts: (t.asserts || []).map((a) => a.code),
          onResult: (r) => {
            const fails = []
            if (r.error) fails.push(`${r.error.type}: ${r.error.message}`)
            else {
              if (t.output != null && normOut(r.stdout) !== normOut(t.output)) fails.push(`output ${JSON.stringify(r.stdout)} ≠ ${JSON.stringify(t.output)}`)
              ;(t.contains || []).forEach((c) => !normOut(r.stdout).includes(normOut(c.text)) && fails.push(`output lacks "${c.text}"`))
              ;(t.asserts || []).forEach((a, i) => !r.asserts[i] && fails.push(`assert failed: ${a.code}`))
              ;(t.mustContain || []).forEach((m) => !normCode(code).includes(normCode(m.text)) && fails.push(`missing "${m.text}"`))
            }
            if (expectPass && fails.length) err(where, `${label} does not pass: ${fails.join('; ')}`)
            if (!expectPass && !fails.length) err(where, `${label} already passes the tests (too easy / broken test)`)
          },
        })
      job(ex.solution, true, 'solution')
      job(ex.starter || '', false, 'starter')
      for (const alt of ex.alsoCorrect || []) job(alt, true, 'alternative answer')
      break
    }
    case 'sql': {
      const r = runSql(ex.solution, ex.checkQuery)
      if (r.error) err(where, 'solution SQL error: ' + r.error)
      else if (!r.result.values.length) err(where, 'solution returns no rows')
      if (ex.ordered && !/order\s+by/i.test(ex.solution)) err(where, 'ordered but no ORDER BY')
      if (ex.starter) {
        const s = runSql(ex.starter, ex.checkQuery)
        if (!s.error && r.result && sameTable(s.result, r.result)) err(where, 'starter already gives the right answer')
      }
      for (const alt of ex.alsoCorrect || []) {
        const a = runSql(alt, ex.checkQuery)
        if (a.error || !sameTable(a.result?.values?.slice().sort(), r.result.values.slice().sort())) err(where, 'alternative answer gives a different result: ' + alt)
      }
      break
    }
    case 'explain':
      if (!ex.model || !ex.model_hi) err(where, 'explain needs model + model_hi')
      if (!(ex.checklist?.length >= 2)) err(where, 'explain needs at least 2 checklist points')
      else if (ex.checklist.some((c) => !c.p || !c.p_hi)) err(where, 'checklist point missing text or Hinglish')
      break
    case 'steps':
      if (!(ex.steps?.length >= 2)) err(where, 'steps needs at least 2 steps')
      ;(ex.steps || []).forEach((s, i) => {
        const w = `${where} step ${i + 1}`
        if (!s.ask || !s.ask_hi) err(w, 'missing ask / ask_hi')
        if (s.options) {
          if (!(s.answer >= 0 && s.answer < s.options.length)) err(w, 'answer index out of range')
          if (new Set(s.options).size !== s.options.length) err(w, 'duplicate options')
          if (s.calc) checkCalc(w, s, (r) => r.stdout.trim() === String(s.options[s.answer]))
        } else checkCalc(w, s, (r) => Math.abs(parseFloat(r.stdout) - s.answer) <= (s.tolerance ?? 0.01))
      })
      break
    default:
      err(where, 'unknown type ' + ex.type)
  }
}

// The `calc` Python of a step must give the step's answer.
function checkCalc(where, s, ok) {
  if (!s.calc) return err(where, 'step needs a `calc`')
  pyJobs.push({
    code: s.calc,
    onResult: (r) => {
      if (r.error) err(where, `calc raises ${r.error.type}: ${r.error.message}`)
      else if (!ok(r)) err(where, `calc prints ${JSON.stringify(r.stdout)} but answer is ${JSON.stringify(s.options ? s.options[s.answer] : s.answer)}`)
    },
  })
}

// Runs a full program built from a tap exercise (fill / arrange / bug).
function runFull(where, code, ex, isSql) {
  if (isSql) {
    const r = runSql(code)
    if (r.error) err(where, 'SQL error: ' + r.error)
    return
  }
  pyJobs.push({
    code,
    inputs: ex.inputs,
    files: ex.files,
    onResult: (r) => {
      if (r.error) err(where, `answer code raises ${r.error.type}: ${r.error.message}`)
      else if (ex.output != null && normOut(r.stdout) !== normOut(ex.output)) err(where, `answer prints ${JSON.stringify(r.stdout)} not ${JSON.stringify(ex.output)}`)
    },
  })
}

let lessonCount = 0
let exCount = 0
for (const file of fs.readdirSync(unitDir).filter((f) => f.endsWith('.json'))) {
  if (only && !file.includes(only)) continue
  let unit
  try {
    unit = JSON.parse(fs.readFileSync(path.join(unitDir, file), 'utf8'))
  } catch (e) {
    err(file, 'invalid JSON: ' + e.message)
    continue
  }
  const lang = unit.track === 'sql' ? 'sql' : 'python'
  for (const l of unit.lessons) {
    if (!l.practice) continue
    lessonCount++
    const W = `${unit.id}/${l.id}`
    if (!l.hook?.title_hi || !l.hook?.text_hi) warn(W, 'hook missing Hinglish')
    if (!l.recap || l.recap.length !== 3) warn(W, 'recap should have 3 bullets')
    if (!l.recap_hi) warn(W, 'missing recap_hi')
    if (l.learn.length < 2 || l.learn.length > 4) warn(W, `${l.learn.length} learn cards (want 2–4)`)
    if (l.practice.length < 5 || l.practice.length > 8) warn(W, `${l.practice.length} exercises (want 5–8)`)
    if (new Set(l.practice.map((e) => e.type)).size < 3) warn(W, 'fewer than 3 different exercise types')
    l.learn.forEach((c, i) => {
      const n = sentences(c.text)
      if (n > 3) err(`${W} card ${i + 1}`, `${n} sentences (max 3)`)
      if (c.text_hi && sentences(c.text_hi) > 3) err(`${W} card ${i + 1}`, `Hinglish has ${sentences(c.text_hi)} sentences (max 3)`)
      if (!c.text_hi) warn(`${W} card ${i + 1}`, 'missing text_hi')
      if (c.code && c.output != null && lang === 'python')
        pyJobs.push({
          code: c.code,
          inputs: c.inputs,
          files: c.files,
          onResult: (r) => {
            if (r.error) err(`${W} card ${i + 1}`, `card code raises ${r.error.type}: ${r.error.message}`)
            else if (normOut(r.stdout) !== normOut(c.output)) err(`${W} card ${i + 1}`, `card prints ${JSON.stringify(r.stdout)} not ${JSON.stringify(c.output)}`)
          },
        })
      if (c.code && lang === 'sql' && !c.noRun) {
        const r = runSql(c.code)
        if (r.error) err(`${W} card ${i + 1}`, 'SQL error: ' + r.error)
        else if (c.resultTable && !sameTable(r.result.values, c.resultTable.rows)) err(`${W} card ${i + 1}`, `resultTable differs from real result ${JSON.stringify(r.result.values)}`)
      }
    })
    l.practice.forEach((ex, i) => {
      exCount++
      checkExercise(`${W} #${i}(${ex.type})`, ex, ex.lang || lang)
    })
    if (l.apply) {
      exCount++
      checkExercise(`${W} apply(${l.apply.type})`, l.apply, l.apply.lang || lang)
    } else warn(W, 'no apply task')
    ;(l.bonus || []).forEach((ex, i) => {
      exCount++
      checkExercise(`${W} bonus #${i}(${ex.type})`, ex, ex.lang || lang)
    })
  }
  if (unit.boss)
    unit.boss.tasks.forEach((ex, i) => {
      exCount++
      checkExercise(`${unit.id}/boss #${i}(${ex.type})`, ex, ex.lang || lang)
    })
  else warn(unit.id, 'no boss')
}

// ---------- practice exams ----------
const examDir = path.join(root, 'src/content/exams')
for (const file of fs.existsSync(examDir) ? fs.readdirSync(examDir) : []) {
  if (only && !file.includes(only)) continue
  const exam = JSON.parse(fs.readFileSync(path.join(examDir, file), 'utf8'))
  const total = exam.questions.reduce((s, q) => s + q.points, 0)
  if (total !== exam.total) err(file, `points add up to ${total}, not ${exam.total}`)
  exam.questions.forEach((q, i) => {
    exCount++
    if (!exam.topics[q.topic]) err(`${file} Q${i + 1}`, 'unknown topic ' + q.topic)
    checkExercise(`${file} Q${i + 1}(${q.type})`, q, 'python')
  })
}

// ---------- run all Python jobs in one go ----------
if (pyJobs.length) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-'))
  const py = process.env.PYTHON || 'python'
  const out = execFileSync(py, [path.join(root, 'scripts/verify_runner.py')], {
    cwd: tmp,
    input: JSON.stringify(pyJobs.map(({ onResult, ...j }) => j)),
    maxBuffer: 64 * 1024 * 1024,
    timeout: 120000,
  })
  JSON.parse(out.toString()).forEach((r, i) => pyJobs[i].onResult(r))
}

console.log(`Checked ${lessonCount} lessons, ${exCount} exercises, ${pyJobs.length} Python runs.`)
if (process.argv.includes('--warnings') || errors.length === 0) warnings.forEach((w) => console.log(w))
errors.forEach((e) => console.log(e))
console.log(errors.length ? `\n${errors.length} problem(s) found.` : '\n✅ All content checks passed.')
process.exit(errors.length ? 1 : 0)
