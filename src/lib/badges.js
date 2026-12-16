import { trackDone } from './content.js'

const lessonCount = (p) => Object.keys(p.completed).filter((k) => !k.startsWith('boss:')).length

export const BADGES = [
  { id: 'first-lesson', emoji: '🎓', name: 'First steps', desc: 'Finish your first lesson', test: (p) => lessonCount(p) >= 1 },
  { id: 'first-code', emoji: '🐍', name: 'Hello, Python', desc: 'Run your first Python code', test: (p) => p.stats.codeRuns >= 1 },
  { id: 'first-query', emoji: '🔎', name: 'First query', desc: 'Run your first SQL query', test: (p) => p.stats.queriesRun >= 1 },
  { id: 'perfect', emoji: '💯', name: 'Perfect lesson', desc: 'Finish a lesson with no mistakes and no hints', test: (p) => p.stats.perfectLessons >= 1 },
  { id: 'bug-hunter', emoji: '🐞', name: 'Bug hunter', desc: 'Fix 5 bugs', test: (p) => p.stats.bugsFixed >= 5 },
  { id: 'mistake-fixer', emoji: '🩹', name: 'Mistake fixer', desc: 'Fix 10 questions from your Mistakes pile', test: (p) => p.stats.mistakesFixed >= 10 },
  { id: 'goal', emoji: '🎯', name: 'Goal getter', desc: 'Reach your daily XP goal', test: (p) => Object.values(p.xpByDay).some((v) => v >= p.dailyGoal) },
  { id: 'on-a-roll', emoji: '🔥', name: 'On a roll', desc: 'Finish 3 lessons in one day', test: (p) => Object.values(p.lessonsByDay).some((v) => v >= 3) },
  { id: 'boss', emoji: '👑', name: 'Boss slayer', desc: 'Beat your first boss challenge', test: (p) => p.stats.bossesBeaten >= 1 },
  { id: 'ten-lessons', emoji: '📚', name: 'Bookworm', desc: 'Finish 10 lessons', test: (p) => lessonCount(p) >= 10 },
  { id: 'xp-500', emoji: '⚡', name: 'XP collector', desc: 'Earn 500 XP', test: (p) => p.xp >= 500 },
  { id: 'xp-2000', emoji: '🌟', name: 'XP legend', desc: 'Earn 2000 XP', test: (p) => p.xp >= 2000 },
  { id: 'python-grad', emoji: '🐍', name: 'Python graduate', desc: 'Finish every Python lesson', test: (p) => trackDone('python', p.completed) },
  { id: 'sql-grad', emoji: '🗄️', name: 'SQL graduate', desc: 'Finish every SQL lesson', test: (p) => trackDone('sql', p.completed) },
]
