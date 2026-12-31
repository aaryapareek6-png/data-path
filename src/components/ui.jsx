// Small shared pieces: buttons, rich text, code boxes, tables, progress bars.
import { useEffect, useState } from 'react'

const BTN = {
  primary: 'bg-brand text-white border-brand-dark hover:brightness-105',
  secondary: 'bg-white text-slate-500 border-slate-300 hover:bg-slate-50',
  blue: 'bg-sky-500 text-white border-sky-700 hover:brightness-105',
  red: 'bg-rose-500 text-white border-rose-700 hover:brightness-105',
  amber: 'bg-amber-400 text-white border-amber-600 hover:brightness-105',
  purple: 'bg-violet-500 text-white border-violet-700 hover:brightness-105',
}

export function Btn({ variant = 'primary', className = '', ...props }) {
  return (
    <button
      {...props}
      className={`rounded-2xl border-2 border-b-4 px-5 py-3 text-sm font-extrabold uppercase tracking-wide transition active:translate-y-[2px] active:border-b-2 disabled:pointer-events-none disabled:opacity-40 ${BTN[variant]} ${className}`}
    />
  )
}

// Turns `code` and **bold** inside lesson text into styled bits.
export function Rich({ text }) {
  const parts = String(text ?? '').split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((p, i) => {
        if (p.length > 1 && p.startsWith('`') && p.endsWith('`'))
          return (
            <code key={i} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.92em] font-semibold text-pink-600">
              {p.slice(1, -1)}
            </code>
          )
        if (p.length > 3 && p.startsWith('**') && p.endsWith('**'))
          return (
            <strong key={i} className="font-extrabold text-slate-800">
              {p.slice(2, -2)}
            </strong>
          )
        return <span key={i}>{p}</span>
      })}
    </>
  )
}

const PY_RE =
  /("[^"]*"|'[^']*')|(#.*)|(\b\d+(?:\.\d+)?\b)|(\b(?:print|True|False|None|if|elif|else|for|while|in|def|return|and|or|not|import|from|as|try|except|finally|with|break|continue|len|range|int|float|str|bool|input|open|type|round|sum|max|min|sorted|list|dict|set|tuple|is|lambda|pass|raise)\b)/g
const SQL_RE =
  /('[^']*')|(--.*)|(\b\d+(?:\.\d+)?\b)|(\b(?:SELECT|FROM|WHERE|AND|OR|NOT|ORDER|BY|LIMIT|LIKE|IN|COUNT|SUM|AVG|MIN|MAX|GROUP|HAVING|JOIN|INNER|LEFT|ON|AS|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DISTINCT|ASC|DESC|INTEGER|TEXT|REAL|PRIMARY|KEY|IS|NULL|BETWEEN|ROUND)\b)/gi

// Small code colouring: text in quotes, numbers, comments, keywords.
export function highlight(line, lang = 'python') {
  const re = new RegExp((lang === 'sql' ? SQL_RE : PY_RE).source, lang === 'sql' ? 'gi' : 'g')
  const out = []
  let last = 0
  let m
  let k = 0
  while ((m = re.exec(line))) {
    if (m.index > last) out.push(line.slice(last, m.index))
    const cls = m[1] ? 'text-emerald-300' : m[2] ? 'italic text-slate-400' : m[3] ? 'text-amber-300' : 'text-sky-300'
    out.push(
      <span key={k++} className={cls}>
        {m[0]}
      </span>,
    )
    last = re.lastIndex
  }
  if (last < line.length) out.push(line.slice(last))
  return out
}

export function Code({ code, output, lang }) {
  return (
    <div className="overflow-hidden rounded-2xl text-sm shadow-sm sm:text-base">
      <pre className="overflow-x-auto bg-slate-800 p-4 font-mono leading-relaxed text-slate-100">
        {code.split('\n').map((l, i) => (
          <div key={i}>{l ? highlight(l, lang) : ' '}</div>
        ))}
      </pre>
      {output != null && (
        <div className="bg-slate-950 px-4 py-3 font-mono">
          <div className="mb-1 text-[10px] font-bold tracking-widest text-slate-500">OUTPUT (what you see on screen)</div>
          <pre className="whitespace-pre-wrap text-lime-300">{output}</pre>
        </div>
      )}
    </div>
  )
}

// A table of rows and columns, like a spreadsheet.
export function TableView({ table, max = 50, small = false, highlightCols }) {
  if (!table) return null
  const rows = table.values ?? table.rows ?? []
  const shown = rows.slice(0, max)
  return (
    <div className="overflow-x-auto rounded-xl border-2 border-slate-200 bg-white">
      <table className={`w-full border-collapse text-left ${small ? 'text-xs' : 'text-sm'}`}>
        <thead>
          <tr className="bg-slate-100">
            {table.columns.map((c, i) => (
              <th key={i} className={`whitespace-nowrap ${small ? 'px-2' : 'px-3'} py-2 font-extrabold ${highlightCols?.includes(c) ? 'text-sky-600' : 'text-slate-600'}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={i} className="border-t border-slate-100">
              {r.map((v, j) => (
                <td
                  key={j}
                  className={`whitespace-nowrap ${small ? 'px-2' : 'px-3'} py-1.5 font-mono ${table.index && j === 0 ? 'bg-slate-50 font-bold text-slate-400' : 'text-slate-700'}`}
                >
                  {v === null ? (
                    <span className="italic text-slate-400">{table.index ? 'None' : 'NULL'}</span>
                  ) : v === 'NaN' && table.index ? (
                    <span className="italic text-amber-500">NaN</span>
                  ) : (
                    String(v)
                  )}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={table.columns.length || 1} className="px-3 py-3 text-center italic text-slate-400">
                (no rows)
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {(table.total ?? rows.length) > shown.length && (
        <div className="px-3 py-1 text-xs text-slate-400">… and {(table.total ?? rows.length) - shown.length} more rows</div>
      )}
    </div>
  )
}

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// A number that counts up from 0 (or just shows it, if motion is reduced).
export function CountUp({ to, ms = 900 }) {
  const [n, setN] = useState(() => (reducedMotion() ? to : 0))
  useEffect(() => {
    if (reducedMotion()) return setN(to)
    let raf
    const t0 = performance.now()
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms)
      setN(Math.round(to * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{n}</>
}

export function Bar({ pct, color = 'bg-brand', className = 'h-4' }) {
  return (
    <div className={`w-full overflow-hidden rounded-full bg-slate-200 ${className}`}>
      <div className={`h-full rounded-full ${color} transition-[width] duration-700 ease-out`} style={{ width: `${Math.min(100, Math.max(0, pct * 100))}%` }} />
    </div>
  )
}

// The top bar inside a lesson or practice session.
export function SessionHeader({ pct, xp, onClose, color }) {
  return (
    <div className="sticky top-0 z-20 bg-[#f7f7f7]/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-4">
        <button onClick={onClose} aria-label="Close" className="text-2xl font-bold text-slate-400 hover:text-slate-600">
          ✕
        </button>
        <Bar pct={pct} color={color} />
        <div className="whitespace-nowrap text-sm font-extrabold text-amber-500">⚡ {xp}</div>
      </div>
    </div>
  )
}
