export const LEVELS = [
  { name: 'Beginner', min: 0, emoji: '🌱' },
  { name: 'Data Intern', min: 100, emoji: '📋' },
  { name: 'Data Analyst', min: 300, emoji: '📊' },
  { name: 'ML Explorer', min: 700, emoji: '🧭' },
  { name: 'Data Scientist', min: 1200, emoji: '🔬' },
  { name: 'Data Wizard', min: 2000, emoji: '🧙' },
]

export function levelInfo(xp) {
  let index = 0
  LEVELS.forEach((l, i) => {
    if (xp >= l.min) index = i
  })
  const current = LEVELS[index]
  const next = LEVELS[index + 1] || null
  const pct = next ? (xp - current.min) / (next.min - current.min) : 1
  return { index, ...current, next, pct }
}
