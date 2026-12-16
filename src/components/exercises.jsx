// All exercise types, plus how to check each one.
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Code, TableView, highlight } from './ui.jsx'
import CodeEditor from './CodeEditor.jsx'
import { shuffle } from '../lib/fx.js'
import { explainError, gradePython, needsPackages, preloadPython, preparePackages, runPython } from '../lib/python.js'
import { explainSqlError, getTable, gradeSql, loadSql, runSql } from '../lib/sqlEngine.js'
import { t } from '../lib/i18n.js'
import { useApp } from '../context.jsx'

export const TYPE_LABEL = {
  en: {
    mcq: 'Choose the right answer',
    predict: 'What will this code show?',
    fill: 'Fill in the blank',
    arrange: 'Put the lines in order',
    bug: 'Spot & fix the bug',
    match: 'Match the pairs',
    code: 'Write the code',
    sql: 'Write the query',
    number: 'Calculate it',
  },
  hi: {
    mcq: 'Sahi answer chuno',
    predict: 'Yeh code kya dikhayega?',
    fill: 'Khaali jagah bharo',
    arrange: 'Lines ko sahi order mein lagao',
    bug: 'Bug dhoondho aur theek karo',
    match: 'Jodi milao',
    code: 'Code likho',
    sql: 'Query likho',
    number: 'Calculate karo',
  },
}

function shuffledIndices(n) {
  const base = [...Array(n).keys()]
  if (n < 2) return base
  let s
  do s = shuffle(base)
  while (s.every((v, i) => v === i))
  return s
}

// Small differences (extra spaces, ' vs ") don't count as wrong.
const norm = (s) => String(s).replace(/\s+/g, ' ').trim().replace(/'/g, '"')

export const blankCount = (ex) => ex.code.split('___').length - 1

export function initialValue(ex) {
  if (ex.type === 'fill') return Array(blankCount(ex)).fill(null)
  if (ex.type === 'arrange') return []
  if (ex.type === 'bug') return { line: null, fix: null }
  if (ex.type === 'code' || ex.type === 'sql') return ex.starter || ''
  if (ex.type === 'number') return ''
  return null
}

// Reads what you typed as a number: "0,48", "0.48", " .48 ", "48%" (→ 0.48 if ex.percent) all work.
export function parseNumber(s, ex = {}) {
  let t = String(s ?? '').trim().replace(/\s+/g, '').replace(',', '.')
  const pct = t.endsWith('%')
  if (pct) t = t.slice(0, -1)
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN
  let v = parseFloat(t)
  if (pct && !ex.percent) v = v / 100
  return v
}
const numTol = (ex) => (ex.tolerance != null ? ex.tolerance : 0.01)

export function canCheck(ex, v) {
  switch (ex.type) {
    case 'mcq':
    case 'predict':
      return v != null
    case 'fill':
      return Array.isArray(v) && v.every((x) => x != null)
    case 'arrange':
      return Array.isArray(v) && v.length === ex.lines.length
    case 'bug':
      return v && v.line != null && v.fix != null
    case 'match':
      return !!(v && v.done)
    case 'code':
    case 'sql':
    case 'number':
      return typeof v === 'string' && v.trim().length > 0
    default:
      return false
  }
}

// Returns { correct, perfect, ... }. "perfect" = correct with no slips. May return a Promise.
export function check(ex, v, lang) {
  if (ex.type === 'code') return gradePython(ex, v, lang)
  if (ex.type === 'sql') return gradeSql(ex, v, lang)
  let ok = false
  switch (ex.type) {
    case 'mcq':
    case 'predict':
      ok = v === ex.answer
      break
    case 'fill':
      ok = v.every((oi, i) => norm(ex.options[oi]) === norm(ex.answers[i]))
      break
    case 'arrange': {
      const chosen = v.map((i) => ex.lines[i])
      const accepted = [ex.lines, ...(ex.alsoAccept || [])]
      ok = accepted.some((a) => a.length === chosen.length && a.every((l, i) => norm(l) === norm(chosen[i])))
      break
    }
    case 'bug':
      ok = v.line === ex.bugLine && v.fix === ex.fixAnswer
      break
    case 'match':
      return { correct: true, perfect: v.wrong === 0 }
    case 'number': {
      const n = parseNumber(v, ex)
      if (Number.isNaN(n)) {
        const msg = lang === 'hi' ? 'Sirf ek number likho, jaise 0.48' : 'Type just one number, like 0.48'
        return { correct: false, perfect: false, fails: [msg] }
      }
      ok = Math.abs(n - ex.answer) <= numTol(ex) + 1e-9
      break
    }
  }
  return { correct: ok, perfect: ok }
}

// The correct answer, shown when you get it wrong or ask for it.
export function answerText(ex) {
  switch (ex.type) {
    case 'mcq':
      return { text: ex.options[ex.answer], code: false }
    case 'predict':
      return { text: ex.options[ex.answer], code: true }
    case 'fill': {
      let i = 0
      return { text: ex.code.replace(/___/g, () => ex.answers[i++]), code: true }
    }
    case 'arrange':
      return { text: ex.lines.join('\n'), code: true }
    case 'bug':
      return { text: `Line ${ex.bugLine + 1} should be:\n${ex.fixOptions[ex.fixAnswer]}`, code: true }
    case 'match':
      return { text: ex.pairs.map((p) => `${p[0]}  →  ${p[1]}`).join('\n'), code: false, pre: true }
    case 'code':
    case 'sql':
      return { text: ex.solution, code: true }
    case 'number':
      return { text: `${ex.answer}${ex.unit ? ' ' + ex.unit : ''}${ex.working ? '\n' + ex.working : ''}`, code: false, pre: true }
    default:
      return null
  }
}

const STATE_CLS = {
  correct: 'border-lime-500 bg-lime-50 text-lime-700',
  wrong: 'border-rose-400 bg-rose-50 text-rose-600',
  selected: 'border-sky-400 bg-sky-50 text-sky-700',
  idle: 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
}

function Choice({ label, selected, state, mono, ...props }) {
  const cls = STATE_CLS[state || (selected ? 'selected' : 'idle')]
  return (
    <button
      {...props}
      className={`w-full rounded-2xl border-2 border-b-4 px-4 py-3 text-left font-bold transition disabled:cursor-default ${mono ? 'whitespace-pre-wrap font-mono' : ''} ${cls}`}
    >
      {label}
    </button>
  )
}

// Options are shown in a random order (the answer is stored by its original index).
const useShuffled = (n, dep) => useMemo(() => shuffledIndices(n), [n, dep])

function ChoiceEx({ ex, value, onChange, locked }) {
  const order = useShuffled(ex.options.length, ex)
  return (
    <div className="space-y-4">
      {ex.code && <Code code={ex.code} lang={ex.lang} />}
      <div className="grid gap-3">
        {order.map((i) => [ex.options[i], i]).map(([o, i]) => (
          <Choice
            key={i}
            label={o}
            mono={ex.type === 'predict' || ex.monoOptions}
            selected={value === i}
            state={locked ? (i === ex.answer ? 'correct' : i === value ? 'wrong' : null) : null}
            disabled={locked}
            onClick={() => onChange(i)}
          />
        ))}
      </div>
    </div>
  )
}

function FillEx({ ex, value, onChange, locked }) {
  const { lang } = useApp()
  const parts = ex.code.split('___')
  const order = useShuffled(ex.options.length, ex)
  const used = new Set(value.filter((x) => x != null))
  const place = (oi) => {
    const i = value.indexOf(null)
    if (i < 0) return
    const nv = [...value]
    nv[i] = oi
    onChange(nv)
  }
  const clear = (bi) => {
    const nv = [...value]
    nv[bi] = null
    onChange(nv)
  }
  return (
    <div className="space-y-6">
      <pre className="whitespace-pre-wrap rounded-2xl bg-slate-800 p-4 font-mono text-sm leading-[2.6] text-slate-100 shadow-sm sm:text-base">
        {parts.map((p, i) => (
          <Fragment key={i}>
            {p}
            {i < parts.length - 1 && (
              <button
                disabled={locked || value[i] == null}
                onClick={() => clear(i)}
                className={`mx-0.5 inline-block min-w-[3.5rem] rounded-lg px-2 text-center align-middle leading-8 ${
                  value[i] == null ? 'border-2 border-dashed border-slate-500 text-transparent' : 'bg-sky-500 font-bold text-white'
                }`}
              >
                {value[i] == null ? '__' : ex.options[value[i]]}
              </button>
            )}
          </Fragment>
        ))}
      </pre>
      <div className="flex flex-wrap justify-center gap-2">
        {order.map((oi) => [ex.options[oi], oi]).map(([o, oi]) => (
          <button
            key={oi}
            disabled={locked || used.has(oi)}
            onClick={() => place(oi)}
            className={`rounded-xl border-2 border-b-4 px-4 py-2 font-mono font-bold ${
              used.has(oi) ? 'border-slate-200 bg-slate-100 text-transparent' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {o}
          </button>
        ))}
      </div>
      {!locked && (
        <p className="text-center text-xs text-slate-400">
          {lang === 'hi' ? 'Word pe tap karo, woh gap mein chala jayega. Bhare hue gap pe tap karke hatao.' : 'Tap a word to put it in the gap. Tap a filled gap to take it out.'}
        </p>
      )}
    </div>
  )
}

function ArrangeEx({ ex, value, onChange, locked }) {
  const { lang } = useApp()
  const order = useMemo(() => shuffledIndices(ex.lines.length), [ex])
  const pool = order.filter((i) => !value.includes(i))
  return (
    <div className="space-y-4">
      <div className="min-h-[8rem] space-y-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-3">
        {value.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">{lang === 'hi' ? 'Neeche wali lines sahi order mein tap karo' : 'Tap the lines below in the right order'}</p>
        )}
        {value.map((li, pos) => (
          <button
            key={li}
            disabled={locked}
            onClick={() => onChange(value.filter((x) => x !== li))}
            className="flex w-full items-center gap-3 rounded-xl bg-slate-800 px-3 py-2 text-left font-mono text-sm text-slate-100 animate-pop"
          >
            <span className="w-4 text-xs text-slate-500">{pos + 1}</span>
            <span className="whitespace-pre">{highlight(ex.lines[li], ex.lang)}</span>
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {pool.map((li) => (
          <button
            key={li}
            disabled={locked}
            onClick={() => onChange([...value, li])}
            className="w-full whitespace-pre rounded-xl border-2 border-b-4 border-slate-300 bg-white px-3 py-2 text-left font-mono text-sm font-semibold hover:bg-slate-50"
          >
            {ex.lines[li]}
          </button>
        ))}
      </div>
    </div>
  )
}

function BugEx({ ex, value, onChange, locked }) {
  const { lang } = useApp()
  const fixOrder = useShuffled(ex.fixOptions.length, ex)
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl bg-slate-800 font-mono text-sm shadow-sm sm:text-base">
        {ex.lines.map((l, i) => {
          const sel = value.line === i
          const reveal = locked && i === ex.bugLine
          return (
            <button
              key={i}
              disabled={locked}
              onClick={() => onChange({ line: i, fix: null })}
              className={`flex w-full gap-3 px-4 py-2.5 text-left text-slate-100 ${
                reveal ? 'bg-rose-500/30' : sel ? 'bg-amber-500/30 ring-2 ring-inset ring-amber-400' : 'hover:bg-slate-700'
              }`}
            >
              <span className="w-4 text-slate-500">{i + 1}</span>
              <span className="whitespace-pre">{highlight(l, ex.lang)}</span>
            </button>
          )
        })}
      </div>
      {value.line == null && <p className="text-center text-xs text-slate-400">{lang === 'hi' ? 'Jo line galat lag rahi hai us pe tap karo.' : 'Tap the line you think is wrong.'}</p>}
      {value.line != null && (
        <div className="space-y-3 animate-pop">
          {/* names the line the learner tapped, so it never gives the answer away */}
          <p className="font-bold text-slate-700">{lang === 'hi' ? `Line ${value.line + 1} kaise theek karein?` : `How should line ${value.line + 1} be fixed?`}</p>
          <div className="grid gap-2">
            {fixOrder.map((i) => [ex.fixOptions[i], i]).map(([o, i]) => (
              <Choice
                key={i}
                label={o}
                mono
                selected={value.fix === i}
                state={locked ? (i === ex.fixAnswer ? 'correct' : i === value.fix ? 'wrong' : null) : null}
                disabled={locked}
                onClick={() => onChange({ ...value, fix: i })}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function MatchEx({ ex, onChange, locked }) {
  const right = useMemo(() => shuffledIndices(ex.pairs.length), [ex])
  const [sel, setSel] = useState(null) // { side: 'L' | 'R', i }
  const [matched, setMatched] = useState([])
  const [bad, setBad] = useState(null)
  const [wrong, setWrong] = useState(0)

  const tap = (side, i) => {
    if (locked || matched.includes(i)) return
    if (!sel || sel.side === side) {
      setSel({ side, i })
      return
    }
    const L = side === 'L' ? i : sel.i
    const R = side === 'R' ? i : sel.i
    setSel(null)
    if (L === R) {
      const m = [...matched, L]
      setMatched(m)
      if (m.length === ex.pairs.length) onChange({ done: true, wrong })
    } else {
      setWrong((w) => w + 1)
      setBad({ L, R })
      setTimeout(() => setBad(null), 600)
    }
  }

  const cell = (side, i, text) => {
    const done = matched.includes(i)
    const isSel = sel && sel.side === side && sel.i === i
    const isBad = bad && (side === 'L' ? bad.L === i : bad.R === i)
    const cls = done
      ? 'border-lime-300 bg-lime-50 text-lime-600'
      : isBad
        ? 'border-rose-400 bg-rose-50 text-rose-600 animate-shake'
        : isSel
          ? 'border-sky-400 bg-sky-50 text-sky-700'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
    return (
      <button
        key={side + i}
        disabled={done || locked}
        onClick={() => tap(side, i)}
        className={`min-h-[3.5rem] w-full rounded-2xl border-2 border-b-4 px-3 py-2 text-sm font-bold transition ${side === 'L' ? 'font-mono' : ''} ${cls}`}
      >
        {text}
      </button>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-3">{ex.pairs.map((p, i) => cell('L', i, p[0]))}</div>
      <div className="space-y-3">{right.map((i) => cell('R', i, ex.pairs[i][1]))}</div>
    </div>
  )
}

/* ---------- Database tables (for SQL) ---------- */

export function DbTable({ name, small = true }) {
  const [data, setData] = useState(null)
  useEffect(() => {
    let alive = true
    getTable(name).then((t) => alive && setData(t))
    return () => {
      alive = false
    }
  }, [name])
  return (
    <div>
      <div className="mb-1 font-mono text-xs font-bold text-slate-500">📋 {name}</div>
      {data ? <TableView table={data} small={small} /> : <div className="text-xs text-slate-400">…</div>}
    </div>
  )
}

export function TablePeek({ names = ['customers', 'products', 'orders'] }) {
  const { lang } = useApp()
  const [sel, setSel] = useState(names[0])
  const [data, setData] = useState({})
  useEffect(() => {
    let alive = true
    getTable(sel).then((tb) => alive && setData((d) => ({ ...d, [sel]: tb })))
    return () => {
      alive = false
    }
  }, [sel])
  return (
    <div className="space-y-2 rounded-2xl border-2 border-slate-200 bg-white p-3">
      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">{t(lang, 'tables')}</div>
      <div className="flex flex-wrap gap-2">
        {names.map((n) => (
          <button
            key={n}
            onClick={() => setSel(n)}
            className={`rounded-xl border-2 px-3 py-1 font-mono text-sm font-bold ${sel === n ? 'border-sky-400 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-500'}`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="max-h-56 overflow-auto">{data[sel] ? <TableView table={data[sel]} small /> : <div className="text-xs text-slate-400">…</div>}</div>
    </div>
  )
}

/* ---------- Write-your-own code (Python) and query (SQL) ---------- */

export function RunOutput({ out }) {
  const { lang } = useApp()
  if (!out) return null
  if (out.py) {
    const e = explainError(out.py.error, lang)
    return (
      <div className="overflow-hidden rounded-2xl bg-slate-950 font-mono text-sm animate-pop">
        <div className="px-4 pt-3 text-[10px] font-bold tracking-widest text-slate-500">{t(lang, 'output').toUpperCase()}</div>
        {out.py.segments ? (
          <div className="space-y-2 px-4 pb-3 pt-1">
            {out.py.segments.map((s, i) =>
              s.table ? (
                <div key={i} className="font-sans">
                  <TableView table={s.table} small />
                  <div className="mt-1 text-[10px] font-bold text-slate-500">
                    {s.table.total} {lang === 'hi' ? 'rows' : s.table.total === 1 ? 'row' : 'rows'} × {s.table.columns.length - 1}{' '}
                    {s.table.columns.length - 1 === 1 ? 'column' : 'columns'}
                  </div>
                </div>
              ) : (
                <pre key={i} className="whitespace-pre-wrap text-lime-300">
                  {s.text.replace(/\n$/, '')}
                </pre>
              ),
            )}
          </div>
        ) : (
          <pre className="whitespace-pre-wrap px-4 pb-3 pt-1 text-lime-300">{out.py.stdout || (!e ? t(lang, 'noOutput') : '')}</pre>
        )}
        {e && (
          <div className="border-t border-slate-800 bg-rose-950/60 px-4 py-3 font-sans text-rose-200">
            <div className="font-mono text-sm font-bold text-rose-300">
              ⚠️ {e.title}: {e.raw}
            </div>
            <div className="mt-1 text-sm">{e.help}</div>
          </div>
        )}
      </div>
    )
  }
  if (out.sql) {
    if (out.sql.error) {
      const e = explainSqlError(out.sql.error, lang)
      return (
        <div className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 animate-pop">
          <div className="font-mono font-bold">⚠️ {e.raw}</div>
          <div className="mt-1">{e.help}</div>
        </div>
      )
    }
    return (
      <div className="animate-pop">
        <div className="mb-1 text-xs font-extrabold uppercase tracking-wider text-slate-400">{t(lang, 'yourResult')}</div>
        <TableView table={out.sql.result} small />
      </div>
    )
  }
  return null
}

function CodeEx({ ex, value, onChange, locked }) {
  const { api, lang } = useApp()
  const isSql = ex.type === 'sql'
  const [status, setStatus] = useState('loading')
  const [running, setRunning] = useState(false)
  const [out, setOut] = useState(null)

  useEffect(() => {
    let alive = true
    const mlCode = !isSql && needsPackages(ex.solution || ex.starter) ? ex.solution || ex.starter : null
    ;(isSql ? loadSql() : preloadPython())
      .then(async () => {
        if (!mlCode) return 'ready'
        if (alive) setStatus('loadingMl')
        const r = await preparePackages(mlCode)
        return r.ok ? 'ready' : 'mlError'
      })
      .then(
        (s) => alive && setStatus(s),
        () => alive && setStatus('error'),
      )
    return () => {
      alive = false
    }
  }, [isSql, ex])

  const run = async () => {
    setRunning(true)
    try {
      if (isSql) {
        // for INSERT/UPDATE/DELETE tasks, show the table after the change
        setOut({ sql: await runSql(value, ex.checkQuery) })
        api?.bump('queriesRun')
      } else {
        setOut({ py: await runPython(value, { inputs: ex.inputs, files: ex.files }) })
        setStatus('ready')
        api?.bump('codeRuns')
      }
    } catch {
      setStatus('error')
    }
    setRunning(false)
  }

  return (
    <div className="space-y-3">
      {isSql && <TablePeek names={ex.tables} />}
      {ex.inputs?.length > 0 && (
        <div className="rounded-xl bg-violet-50 px-3 py-2 text-sm text-violet-800">
          ⌨️ {t(lang, 'inputsNote')}{' '}
          {ex.inputs.map((x, i) => (
            <code key={i} className="mx-0.5 rounded bg-white px-1.5 font-mono font-bold">
              {x}
            </code>
          ))}
        </div>
      )}
      {ex.files &&
        Object.entries(ex.files).map(([name, content]) => (
          <details key={name} className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900" open>
            <summary className="cursor-pointer font-bold">
              📄 {t(lang, 'fileNote')} <code className="font-mono">{name}</code>
            </summary>
            <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-white p-2 font-mono text-xs">{content}</pre>
          </details>
        ))}
      <div className="kb-block space-y-3">
      <CodeEditor value={value} onChange={onChange} lang={isSql ? 'sql' : 'python'} readOnly={locked} />
      <div className="flex items-center gap-3">
        <button
          onClick={run}
          disabled={running || locked || !value.trim()}
          className="rounded-xl border-2 border-b-4 border-sky-600 bg-sky-500 px-4 py-2 text-sm font-extrabold text-white disabled:opacity-40"
        >
          {running ? t(lang, 'running') : t(lang, 'run')}
        </button>
        <span className="text-xs text-slate-400">
          {status === 'loading' && (isSql ? t(lang, 'loadingSql') : t(lang, 'loadingPython'))}
          {status === 'error' && <span className="text-rose-500">{t(lang, 'pythonFailed')}</span>}
          {status === 'loadingMl' &&
            (lang === 'hi'
              ? '⏳ Data tools (pandas / scikit-learn) download ho rahe hain… sirf pehli baar, ek minute lag sakta hai.'
              : '⏳ Downloading the data tools (pandas / scikit-learn)… first time only, can take a minute.')}
          {status === 'mlError' && (
            <span className="text-rose-500">
              {lang === 'hi' ? 'Data tools download nahi hue. Internet check karke Run dabao.' : "Couldn't download the data tools. Check your internet, then press Run."}
            </span>
          )}
          {status === 'ready' && !out && (lang === 'hi' ? 'Run se try karo, phir Check dabao.' : 'Try it with Run, then press Check.')}
        </span>
      </div>
      </div>
      <RunOutput out={out} />
    </div>
  )
}

// "Calculate it": a worked formula (optional) and one box for the number.
function NumberEx({ ex, value, onChange, locked }) {
  const { lang } = useApp()
  return (
    <div className="space-y-4">
      {ex.code && <Code code={ex.code} lang={ex.lang} />}
      {ex.formula && (
        <div className="rounded-2xl bg-violet-50 px-4 py-3 text-center font-mono text-base font-bold text-violet-800">
          {ex.formula}
        </div>
      )}
      <div className="flex items-center justify-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          disabled={locked}
          onChange={(e) => onChange(e.target.value)}
          placeholder={lang === 'hi' ? 'Number likho' : 'Your number'}
          aria-label={lang === 'hi' ? 'Tumhara jawab' : 'Your answer'}
          className="w-56 rounded-2xl border-2 border-b-4 border-slate-300 bg-white px-4 py-3 text-center font-mono text-2xl font-black text-slate-800 outline-none placeholder:text-lg placeholder:font-bold placeholder:text-slate-400 focus:border-sky-400 disabled:bg-slate-50"
        />
        {ex.unit && <span className="font-bold text-slate-500">{ex.unit}</span>}
      </div>
      {!locked && (
        <p className="text-center text-xs text-slate-400">
          {ex.decimals != null
            ? lang === 'hi'
              ? `${ex.decimals} decimal tak round karo.`
              : `Round to ${ex.decimals} decimal${ex.decimals === 1 ? '' : 's'}.`
            : lang === 'hi'
              ? 'Thoda sa rounding farak chalega.'
              : 'Small rounding differences are fine.'}
        </p>
      )}
    </div>
  )
}

export function ExerciseView(props) {
  switch (props.ex.type) {
    case 'number':
      return <NumberEx {...props} />
    case 'mcq':
    case 'predict':
      return <ChoiceEx {...props} />
    case 'fill':
      return <FillEx {...props} />
    case 'arrange':
      return <ArrangeEx {...props} />
    case 'bug':
      return <BugEx {...props} />
    case 'match':
      return <MatchEx {...props} />
    case 'code':
    case 'sql':
      return <CodeEx {...props} />
    default:
      return <p className="text-rose-500">Unknown exercise type: {props.ex.type}</p>
  }
}
