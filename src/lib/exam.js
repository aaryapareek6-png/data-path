// Points and grade for a practice exam.
import { stepOk } from './steps.js'

export function questionPoints(q, v) {
  if (q.type === 'mcq') return v === q.answer ? q.points : 0
  if (q.type === 'explain') return (q.points * v.ticks.filter(Boolean).length) / v.ticks.length
  // steps: each step has its own points, or an equal share
  return q.steps.reduce((s, st, i) => s + (stepOk(st, v.vals[i]) ? (st.pts ?? q.points / q.steps.length) : 0), 0)
}

// (points − guess) / (total − guess) × 10, kept between 0 and 10
export function examGrade(points, exam) {
  return Math.min(10, Math.max(0, ((points - exam.guess) / (exam.total - exam.guess)) * 10))
}
