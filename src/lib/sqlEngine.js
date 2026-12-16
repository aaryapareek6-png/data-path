// SQL inside the browser (sql.js = SQLite). Every run starts from a fresh copy
// of the shop database, so you can't break anything.
import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import seed from '../content/db/shop.sql?raw'
import { fixQuotes } from './answerMatch.js'

let SQLp = null
export function loadSql() {
  SQLp = SQLp || initSqlJs({ locateFile: () => wasmUrl })
  return SQLp
}

// Runs a query on a fresh database. If checkQuery is given, runs that afterwards
// and returns its result (used for INSERT / UPDATE / DELETE / CREATE exercises).
// Small things people type by accident: curly phone quotes, and a full stop at the very end.
export const tidySql = (q) =>
  fixQuotes(q)
    .replace(/[\s.;]+$/, '')
    .trim()

// Same query, but text comparisons like city = 'delft' ignore capital letters.
const relaxCase = (q) => q.replace(/(=|!=|<>)\s*('(?:[^']|'')*')/g, '$1 $2 COLLATE NOCASE')

export async function runSql(query, checkQuery) {
  const SQL = await loadSql()
  const db = new SQL.Database()
  try {
    db.exec(seed)
    let res = db.exec(tidySql(query))
    if (checkQuery) res = db.exec(checkQuery)
    const last = res[res.length - 1]
    return { result: last ? { columns: last.columns, values: last.values } : { columns: [], values: [] }, error: null }
  } catch (e) {
    return { result: null, error: String(e.message || e) }
  } finally {
    db.close()
  }
}

const tableCache = {}
export async function getTable(name) {
  if (!tableCache[name]) tableCache[name] = (await runSql(`SELECT * FROM ${name}`)).result
  return tableCache[name]
}

export function explainSqlError(msg, lang = 'en') {
  const m = String(msg)
  let help
  const hi = lang === 'hi'
  if (/no such column: (\S+)/.test(m)) {
    const c = m.match(/no such column: (\S+)/)[1]
    help = hi
      ? `"${c}" naam ka koi column nahi hai. Upar table list mein spelling check karo. Text ko 'single quotes' mein likhna hota hai.`
      : `There's no column called "${c}". Check the spelling in the tables above. Text values need 'single quotes'.`
  } else if (/no such table: (\S+)/.test(m)) {
    const t = m.match(/no such table: (\S+)/)[1]
    help = hi ? `"${t}" naam ki koi table nahi hai. Tables: customers, products, orders.` : `There's no table called "${t}". The tables are: customers, products, orders.`
  } else if (/syntax error/.test(m)) {
    help = hi
      ? 'SQL yeh query padh nahi paaya. Spelling, commas aur keywords ka order check karo (SELECT … FROM … WHERE …).'
      : "SQL couldn't read this query. Check spelling, commas and the order of keywords (SELECT … FROM … WHERE …)."
  } else if (/incomplete input/.test(m)) {
    help = hi ? 'Query adhoori hai. Kuch missing hai, jaise closing bracket ya quote.' : 'The query is unfinished. Something is missing, like a closing bracket or quote.'
  } else if (/misuse of aggregate/.test(m)) {
    help = hi ? 'COUNT/SUM/AVG ko WHERE mein use nahi kar sakte. Uske liye HAVING use karo.' : "You can't use COUNT/SUM/AVG inside WHERE. Use HAVING for that."
  } else if (/ambiguous column name: (\S+)/.test(m)) {
    help = hi ? 'Yeh column do tables mein hai. Table ka naam aage likho, jaise orders.id' : 'This column exists in two tables. Put the table name in front, like orders.id'
  } else help = hi ? 'Query mein error hai. Message dhyan se padho.' : 'There is an error in the query. Read the message carefully.'
  return { title: 'SQL error', raw: m, help }
}

function compare(user, expected, ordered, lang) {
  const hi = lang === 'hi'
  const exp = expected.columns.map((c) => c.toLowerCase())
  const cols = user.columns.map((c) => c.toLowerCase())
  let rows = user.values
  if (expected.values.length === 0 && rows.length === 0) return null
  if (cols.length !== exp.length)
    return hi ? `Tumhare result mein ${cols.length} column(s) hain, chahiye ${exp.length}.` : `Your result has ${cols.length} column(s). It should have ${exp.length}.`
  // Same columns in a different order is fine.
  if (new Set(cols).size === cols.length && exp.every((c) => cols.includes(c))) {
    const idx = exp.map((c) => cols.indexOf(c))
    rows = rows.map((r) => idx.map((i) => r[i]))
  }
  if (rows.length !== expected.values.length)
    return hi ? `Tumhare result mein ${rows.length} rows hain, chahiye ${expected.values.length}.` : `Your result has ${rows.length} row(s). It should have ${expected.values.length}.`
  const key = (r) => JSON.stringify(r.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)))
  const A = rows.map(key)
  const B = expected.values.map(key)
  if (ordered) {
    if (A.every((a, i) => a === B[i])) return null
    if ([...A].sort().join() === [...B].sort().join())
      return hi ? 'Rows sahi hain, par order galat hai. ORDER BY check karo.' : 'Right rows, but in the wrong order. Check your ORDER BY.'
    return hi ? 'Kuch values expected result se alag hain.' : 'Some values are different from the expected result.'
  }
  A.sort()
  B.sort()
  return A.every((a, i) => a === B[i]) ? null : hi ? 'Kuch values expected result se alag hain.' : 'Some values are different from the expected result.'
}

export async function gradeSql(ex, query, lang = 'en') {
  const user = await runSql(query, ex.checkQuery)
  const sol = await runSql(ex.solution, ex.checkQuery)
  if (user.error) {
    const e = explainSqlError(user.error, lang)
    return { correct: false, perfect: false, fails: [`${e.raw}: ${e.help}`], table: null, expectedTable: sol.result }
  }
  const why = compare(user.result, sol.result, !!ex.ordered, lang)
  if (why) {
    // Only wrong because of capital letters in a text value ('delft' vs 'Delft')? Accept, with a tip.
    const relaxed = relaxCase(tidySql(query))
    if (relaxed !== tidySql(query)) {
      const again = await runSql(relaxed, ex.checkQuery)
      if (!again.error && !compare(again.result, sol.result, !!ex.ordered, lang)) {
        const note =
          lang === 'hi'
            ? "Accept kiya! Chhota tip: text values mein capital letters matter karte hain ('Delft' aur 'delft' alag hain). Data jaisa likha hai waisa hi likho."
            : "Accepted! Small tip: capital letters matter in text values ('Delft' and 'delft' are different). Write them exactly like in the data."
        return { correct: true, perfect: true, note, fails: [], table: again.result, expectedTable: sol.result }
      }
    }
  }
  return { correct: !why, perfect: !why, fails: why ? [why] : [], table: user.result, expectedTable: sol.result }
}
