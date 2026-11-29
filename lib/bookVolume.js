/**
 * Объём книги из таблицы команды (lib/data/bookPagesSheet.js) — без ручного ввода.
 * Находим строку таблицы по названию книги и берём страницы и слова на странице;
 * коэффициент — по словам на странице (lib/points.js → coefForWords), из таблицы — только если слов нет.
 */
import { SHEET_PAGES } from './data/bookPagesSheet'
import { normTitle, score } from './sheetPages'
import { coefForWords, cleanCoef } from './points'

// Живая таблица команды: сайт перечитывает её раз в 10 минут; если Google недоступен — копия из lib/data
const SHEET_CSV = 'https://docs.google.com/spreadsheets/d/1NhTlEFvKYfbPzk1oJhasQhfQfvuMvpPu20syBs979jg/gviz/tq?tqx=out:csv&gid=1793365509'
const TTL = 10 * 60 * 1000
let live = { at: 0, rows: null }
let cache = { rows: null, index: null }

function parseCsvLine(line) {
  const out = []; let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ } else if (c === '"') q = false; else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out
}

/** Колонки таблицы: №, название, слов на странице, страниц всего, коэффициент. */
function parseSheet(text) {
  return text.split(/\r?\n/).slice(1).map(parseCsvLine)
    .map(r => [String(r[1] || '').trim(), parseFloat(r[2]) || null, parseInt(r[3]) || null, parseFloat(r[4]) || null])
    .filter(r => r[0] && (r[1] || r[2]))
}

async function sheetRows() {
  if (live.rows && Date.now() - live.at < TTL) return live.rows
  try {
    const res = await fetch(SHEET_CSV, { cache: 'no-store', signal: AbortSignal.timeout(4000) })
    if (res.ok) {
      const rows = parseSheet(await res.text())
      if (rows.length > 50) live = { at: Date.now(), rows }
    }
  } catch (e) {
    console.warn('[bookVolume] таблица команды недоступна, беру сохранённую копию:', e.message)
  }
  // Новые строки из живой таблицы + старая копия (на случай, если строку случайно удалили)
  return live.rows || SHEET_PAGES
}

function buildIndex(rows) {
  const byNorm = new Map()
  for (const row of rows) {
    const n = normTitle(row[0])
    if (!n) continue
    if (!byNorm.has(n)) byNorm.set(n, [])
    byNorm.get(n).push(row)
  }
  return [...byNorm].map(([n, rows]) => ({ n, rows }))
}

const toVolume = row => {
  const [title, words, pages, sheetCoef] = row
  const w = parseInt(words) || null
  const p = parseInt(pages) || null
  if (!p && !w) return null
  return { sheetTitle: title, pages: p, words: w, coef: coefForWords(w) ?? cleanCoef(sheetCoef) ?? 1 }
}

function lookup(idx, title) {
  const n = normTitle(title)
  if (!n || n.length < 3) return null
  const same = rows => rows.every(r => r[1] === rows[0][1] && r[2] === rows[0][2])

  const exact = idx.find(x => x.n === n)
  if (exact) return same(exact.rows) ? toVolume(exact.rows[0]) : null
  if (n.length < 8) return null

  // «Одно название внутри другого» засчитываем, только если они почти одной длины —
  // иначе «Маленький принц» совпал бы с «Маленький принц. Планета людей»
  const ranked = idx
    .filter(x => Math.min(x.n.length, n.length) / Math.max(x.n.length, n.length) >= 0.6)
    .map(x => ({ x, s: score(n, x.n) }))
    .filter(r => r.s >= 0.88)
    .sort((a, b) => b.s - a.s)
  if (!ranked.length) return null
  if (ranked.length > 1 && ranked[1].s >= ranked[0].s - 0.03) return null
  return same(ranked[0].x.rows) ? toVolume(ranked[0].x.rows[0]) : null
}

/** Поиск по таблице: (title) => { sheetTitle, pages, words, coef } | null. Один вызов — на весь запрос. */
export async function sheetLookup() {
  const rows = await sheetRows()
  if (cache.rows !== rows) cache = { rows, index: buildIndex(rows) }
  const idx = cache.index
  return title => lookup(idx, title)
}

export async function sheetVolume(title) {
  return (await sheetLookup())(title)
}

/**
 * Дописать книге недостающие страницы / слова на странице / коэффициент из таблицы.
 * Уже введённые данные не трогаем. Возвращает итог: { pages, words, coef, fromSheet }.
 */
export async function ensureBookVolume(db, book) {
  const pages = parseInt(book.pages) || 0
  const words = parseInt(book.words_per_page) || 0
  const coef = book.page_coef != null ? Number(book.page_coef) : null
  if (pages && words) return { pages, words, coef: coef ?? coefForWords(words) ?? 1, fromSheet: false }

  const v = await sheetVolume(book.title)
  if (!v) return { pages, words: words || null, coef: coef ?? 1, fromSheet: false }

  const nextPages = pages || v.pages || 0
  const nextWords = words || v.words || null
  const nextCoef = coefForWords(nextWords) ?? coef ?? v.coef ?? 1
  await db.query(
    `UPDATE books SET pages = COALESCE(NULLIF(pages, 0), $2), words_per_page = COALESCE(words_per_page, $3),
            page_coef = $4, updated_at = NOW() WHERE id = $1`,
    [book.id, nextPages || null, nextWords, nextCoef])
  return { pages: nextPages, words: nextWords, coef: nextCoef, fromSheet: true }
}
