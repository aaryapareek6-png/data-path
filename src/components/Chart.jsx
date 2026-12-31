// Small charts drawn from lesson JSON: scatter, bar, confusion matrix, decision tree, dendrogram.
// They are simple on purpose: just enough to "read the chart" in a lesson.

import { useId } from 'react'

const COLORS = ['#0ea5e9', '#f97316', '#22c55e', '#a855f7', '#e11d48']
const W = 320
const H = 220
const PAD = { l: 38, r: 12, t: 12, b: 34 }

function scale(min, max, a, b) {
  const span = max - min || 1
  return (v) => a + ((v - min) / span) * (b - a)
}
const niceTicks = (min, max) => {
  const span = max - min || 1
  const step = Math.pow(10, Math.floor(Math.log10(span / 4)))
  const k = [1, 2, 5, 10].find((m) => span / (step * m) <= 5) || 10
  const s = step * k
  const out = []
  for (let v = Math.ceil(min / s) * s; v <= max + 1e-9; v += s) out.push(+v.toFixed(6))
  return out
}

function Scatter({ c }) {
  const clip = 'c' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const series = c.series || []
  const all = [
    ...series.flatMap((s) => s.points),
    ...(c.curve || []),
    ...(c.curves || []).flatMap((k) => k.points),
    ...(c.query ? [c.query] : []),
  ]
  const xs = all.map((p) => p[0])
  const ys = all.map((p) => p[1])
  const [x0, x1] = c.xRange || [Math.min(0, ...xs), Math.max(...xs) * 1.1 || 1]
  const [y0, y1] = c.yRange || [Math.min(0, ...ys), Math.max(...ys) * 1.1 || 1]
  const X = scale(x0, x1, PAD.l, W - PAD.r)
  const Y = scale(y0, y1, H - PAD.b, PAD.t)
  const lineY = (l, x) => l.w0 + l.w1 * x
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md" role="img" aria-label={c.title || 'chart'}>
      {!c.noTicks && niceTicks(x0, x1).map((t) => (
        <g key={'x' + t}>
          <line x1={X(t)} x2={X(t)} y1={PAD.t} y2={H - PAD.b} stroke="#f1f5f9" />
          <text x={X(t)} y={H - PAD.b + 13} fontSize="9" textAnchor="middle" fill="#94a3b8">{t}</text>
        </g>
      ))}
      {!c.noTicks && niceTicks(y0, y1).map((t) => (
        <g key={'y' + t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={Y(t)} y2={Y(t)} stroke="#f1f5f9" />
          <text x={PAD.l - 5} y={Y(t) + 3} fontSize="9" textAnchor="end" fill="#94a3b8">{t}</text>
        </g>
      ))}
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="#94a3b8" />
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} stroke="#94a3b8" />
      {c.xLabel && <text x={(PAD.l + W - PAD.r) / 2} y={H - 4} fontSize="10" textAnchor="middle" fill="#475569" fontWeight="700">{c.xLabel}</text>}
      {c.yLabel && (
        <text x={10} y={(PAD.t + H - PAD.b) / 2} fontSize="10" textAnchor="middle" fill="#475569" fontWeight="700" transform={`rotate(-90 10 ${(PAD.t + H - PAD.b) / 2})`}>
          {c.yLabel}
        </text>
      )}
      {c.diagonal && <line x1={X(x0)} y1={Y(y0)} x2={X(x1)} y2={Y(y1)} stroke="#cbd5e1" strokeDasharray="4 3" />}
      {(c.vlines || []).map((v, i) => (
        <line key={'v' + i} x1={X(v)} x2={X(v)} y1={PAD.t} y2={H - PAD.b} stroke="#64748b" strokeDasharray="5 3" strokeWidth="1.5" />
      ))}
      {(c.hlines || []).map((v, i) => (
        <line key={'h' + i} x1={PAD.l} x2={W - PAD.r} y1={Y(v)} y2={Y(v)} stroke="#64748b" strokeDasharray="5 3" strokeWidth="1.5" />
      ))}
      <clipPath id={clip}>
        <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} />
      </clipPath>
      {(c.lines || []).map((l, i) => (
        <line key={'l' + i} clipPath={`url(#${clip})`} x1={X(x0)} y1={Y(lineY(l, x0))} x2={X(x1)} y2={Y(lineY(l, x1))} stroke={l.color || '#e11d48'} strokeWidth="2" strokeDasharray={l.dash ? '5 4' : undefined} />
      ))}
      {(c.curves || []).map((k, i) => (
        <g key={'k' + i}>
          <polyline points={k.points.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')} fill="none" stroke={k.color || COLORS[i]} strokeWidth="2.5" strokeLinejoin="round" />
          {k.dots && k.points.map((p, j) => <circle key={j} cx={X(p[0])} cy={Y(p[1])} r="3.5" fill={k.color || COLORS[i]} />)}
        </g>
      ))}
      {c.curve && <polyline points={c.curve.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')} fill="none" stroke={c.curveColor || '#e11d48'} strokeWidth="2" />}
      {c.query && c.radius != null && (
        <circle cx={X(c.query[0])} cy={Y(c.query[1])} r={Math.abs(X(c.query[0] + c.radius) - X(c.query[0]))} fill="#facc1522" stroke="#eab308" strokeDasharray="3 2" />
      )}
      {series.map((s, si) =>
        s.points.map((p, pi) =>
          s.marker === 'x' ? (
            <text key={si + '-' + pi} x={X(p[0])} y={Y(p[1]) + 4} fontSize="13" textAnchor="middle" fontWeight="900" fill={s.color || COLORS[si]}>
              ×
            </text>
          ) : (
            <circle key={si + '-' + pi} cx={X(p[0])} cy={Y(p[1])} r={s.big ? 7 : 4.5} fill={s.color || COLORS[si]} stroke="#fff" strokeWidth="1.2" />
          ),
        ),
      )}
      {(c.arrows || []).map((a, i) => {
        const [x1, y1, x2, y2] = [X(a.from[0]), Y(a.from[1]), X(a.to[0]), Y(a.to[1])]
        const th = Math.atan2(y2 - y1, x2 - x1)
        const tip = (d) => `${x2 - 9 * Math.cos(th + d)},${y2 - 9 * Math.sin(th + d)}`
        return (
          <g key={'a' + i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={a.color || '#111827'} strokeWidth="2.5" />
            <polygon points={`${x2},${y2} ${tip(0.45)} ${tip(-0.45)}`} fill={a.color || '#111827'} />
          </g>
        )
      })}
      {(c.labels || []).map((l, i) => (
        <text key={'t' + i} x={X(l.at[0])} y={Y(l.at[1])} fontSize="10" fontWeight="800" textAnchor="middle" fill={l.color || '#334155'} stroke="#fff" strokeWidth="3" paintOrder="stroke">
          {l.text}
        </text>
      ))}
      {c.query && (
        <text x={X(c.query[0])} y={Y(c.query[1]) + 5} fontSize="15" textAnchor="middle" fontWeight="900" fill="#111827">
          ?
        </text>
      )}
    </svg>
  )
}

function Legend({ items }) {
  return (
    <div className="mt-1 flex flex-wrap justify-center gap-3 text-xs font-bold text-slate-500">
      {items.map((s, i) => (
        <span key={i} className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-full" style={{ background: s.color || COLORS[i] }} /> {s.name}
        </span>
      ))}
    </div>
  )
}

function Bars({ c }) {
  const max = Math.max(...c.values, 0) || 1
  return (
    <div className="space-y-1.5">
      {c.labels.map((l, i) => (
        <div key={i} className="flex items-center gap-2 text-sm">
          <span className="w-24 shrink-0 truncate text-right font-bold text-slate-600">{l}</span>
          <div className="h-5 flex-1 rounded bg-slate-100">
            <div className="h-5 rounded" style={{ width: `${(c.values[i] / max) * 100}%`, background: COLORS[0] }} />
          </div>
          <span className="w-12 font-mono text-xs text-slate-500">{c.values[i]}</span>
        </div>
      ))}
    </div>
  )
}

// matrix = [[TP, FN], [FP, TN]] with rows = actual, columns = predicted
function Confusion({ c }) {
  const [pos, neg] = c.labels || ['positive', 'negative']
  const m = c.matrix
  const cell = (v, good, tag) => (
    <td className={`h-16 w-24 rounded-xl text-center ${good ? 'bg-lime-100 text-lime-800' : 'bg-rose-100 text-rose-700'}`}>
      <div className="text-2xl font-black">{v}</div>
      {tag && <div className="text-[10px] font-extrabold">{tag}</div>}
    </td>
  )
  return (
    <table className="mx-auto border-separate border-spacing-1.5 text-sm">
      <tbody>
        <tr>
          <td />
          <td colSpan={2} className="text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Predicted
          </td>
        </tr>
        <tr>
          <td />
          <td className="text-center font-bold text-slate-600">{pos}</td>
          <td className="text-center font-bold text-slate-600">{neg}</td>
        </tr>
        <tr>
          <td className="pr-1 text-right font-bold text-slate-600">
            <span className="block text-[10px] uppercase text-slate-400">Actual</span>
            {pos}
          </td>
          {cell(m[0][0], true, c.tags !== false && 'TP')}
          {cell(m[0][1], false, c.tags !== false && 'FN')}
        </tr>
        <tr>
          <td className="pr-1 text-right font-bold text-slate-600">
            <span className="block text-[10px] uppercase text-slate-400">Actual</span>
            {neg}
          </td>
          {cell(m[1][0], false, c.tags !== false && 'FP')}
          {cell(m[1][1], true, c.tags !== false && 'TN')}
        </tr>
      </tbody>
    </table>
  )
}

// node = { q: "hours > 4?", yes: node, no: node } or { leaf: "pass", note: "3 pass / 0 fail" }
function TreeNode({ n }) {
  if (n.leaf != null)
    return (
      <div className="rounded-xl border-2 border-lime-400 bg-lime-50 px-3 py-1.5 text-center">
        <div className="font-extrabold text-lime-800">{n.leaf}</div>
        {n.note && <div className="text-[10px] font-bold text-lime-700">{n.note}</div>}
      </div>
    )
  return (
    <div className="flex flex-col items-center">
      <div className="rounded-xl border-2 border-sky-400 bg-sky-50 px-3 py-1.5 text-center font-mono text-sm font-bold text-sky-800">
        {n.q}
        {n.note && <div className="font-sans text-[10px] text-sky-600">{n.note}</div>}
      </div>
      <div className="mt-1 flex gap-3">
        <div className="flex flex-col items-center">
          <span className="text-[10px] font-extrabold text-slate-400">yes ↙</span>
          <TreeNode n={n.yes} />
        </div>
        <div className="flex flex-col items-center">
          <span className="text-[10px] font-extrabold text-slate-400">↘ no</span>
          <TreeNode n={n.no} />
        </div>
      </div>
    </div>
  )
}

// labels: leaf names; merges: [[a, b, height], …] where a/b index leaves (0…n-1) or earlier merges (n, n+1, …)
function Dendrogram({ c }) {
  const n = c.labels.length
  const maxH = Math.max(...c.merges.map((m) => m[2])) * 1.1
  const X = scale(0, n - 1, PAD.l + 10, W - PAD.r - 10)
  const Y = scale(0, maxH, H - PAD.b, PAD.t)
  const pos = c.labels.map((_, i) => ({ x: X(c.order ? c.order.indexOf(i) : i), h: 0 }))
  const segs = []
  c.merges.forEach(([a, b, h]) => {
    const A = pos[a]
    const B = pos[b]
    segs.push([A.x, Y(A.h), A.x, Y(h)], [B.x, Y(B.h), B.x, Y(h)], [A.x, Y(h), B.x, Y(h)])
    pos.push({ x: (A.x + B.x) / 2, h })
  })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md" role="img" aria-label="dendrogram">
      {niceTicks(0, maxH).map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={Y(t)} y2={Y(t)} stroke="#f1f5f9" />
          <text x={PAD.l - 5} y={Y(t) + 3} fontSize="9" textAnchor="end" fill="#94a3b8">{t}</text>
        </g>
      ))}
      {c.cut != null && <line x1={PAD.l} x2={W - PAD.r} y1={Y(c.cut)} y2={Y(c.cut)} stroke="#e11d48" strokeDasharray="5 3" strokeWidth="1.5" />}
      {segs.map((s, i) => (
        <line key={i} x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} stroke="#0ea5e9" strokeWidth="2" />
      ))}
      {c.labels.map((l, i) => (
        <text key={l} x={pos[i].x} y={H - PAD.b + 14} fontSize="10" textAnchor="middle" fill="#475569" fontWeight="700">
          {l}
        </text>
      ))}
      <text x={10} y={(PAD.t + H - PAD.b) / 2} fontSize="10" textAnchor="middle" fill="#475569" fontWeight="700" transform={`rotate(-90 10 ${(PAD.t + H - PAD.b) / 2})`}>
        {c.yLabel || 'merge distance'}
      </text>
    </svg>
  )
}

// X · w = y drawn as blocks. items: [{ name, rows, cols, note }]
function Shapes({ c }) {
  const u = 9
  const box = (r, k, label, cls) => (
    <div className={`flex items-center justify-center rounded border-2 text-sm font-black ${cls}`} style={{ width: k * u + 14, height: r * u + 14 }}>
      {label}
    </div>
  )
  return (
    <div className="flex flex-wrap items-end justify-center gap-x-8 gap-y-4 py-1">
      {c.items.map((s) => (
        <div key={s.name} className="text-center">
          <div className="flex items-center justify-center gap-1.5">
            {box(s.rows, s.cols, 'X', 'border-sky-400 bg-sky-50 text-sky-700')}
            {box(s.cols, 1, 'w', 'border-lime-400 bg-lime-50 text-lime-700')}
            <span className="font-black text-slate-400">=</span>
            {box(s.rows, 1, 'y', 'border-rose-300 bg-rose-50 text-rose-600')}
          </div>
          <div className="mt-1 text-sm font-extrabold text-slate-700">{s.name}</div>
          <div className="max-w-[9rem] text-[11px] font-bold text-slate-500">{s.note}</div>
        </div>
      ))}
    </div>
  )
}

export default function Chart({ chart }) {
  if (!chart) return null
  return (
    <figure className="rounded-2xl border border-slate-200 bg-white p-3">
      {chart.title && <figcaption className="mb-1 text-center text-xs font-extrabold text-slate-500">{chart.title}</figcaption>}
      <div className="flex justify-center overflow-x-auto">
        {chart.type === 'scatter' && <Scatter c={chart} />}
        {chart.type === 'bar' && <div className="w-full max-w-md"><Bars c={chart} /></div>}
        {chart.type === 'confusion' && <Confusion c={chart} />}
        {chart.type === 'tree' && <TreeNode n={chart.root} />}
        {chart.type === 'shapes' && <Shapes c={chart} />}
        {chart.type === 'dendrogram' && <Dendrogram c={chart} />}
      </div>
      {chart.type === 'scatter' && chart.series?.length > 1 && <Legend items={chart.series} />}
      {chart.type === 'scatter' && chart.curves?.some((k) => k.name) && <Legend items={chart.curves} />}
    </figure>
  )
}
