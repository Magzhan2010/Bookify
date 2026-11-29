/**
 * Объём книги из таблицы команды (lib/data/bookPagesSheet.js) — без ручного ввода.
 * Находим строку таблицы по названию книги и берём страницы и слова на странице;
 * коэффициент — по словам на странице (lib/points.js → coefForWords), из таблицы — только если слов нет.
 */
import { SHEET_PAGES } from './data/bookPagesSheet'
import { normTitle, score } from './sheetPages'
import { coefForWords, cleanCoef } from './points'

let INDEX = null
function index() {
  if (INDEX) return INDEX
  const byNorm = new Map()
  for (const row of SHEET_PAGES) {
    const n = normTitle(row[0])
    if (!n) continue
    if (!byNorm.has(n)) byNorm.set(n, [])
    byNorm.get(n).push(row)
  }
  INDEX = [...byNorm].map(([n, rows]) => ({ n, rows }))
  return INDEX
}

const toVolume = row => {
  const [title, words, pages, sheetCoef] = row
  const w = parseInt(words) || null
  const p = parseInt(pages) || null
  if (!p && !w) return null
  return { sheetTitle: title, pages: p, words: w, coef: coefForWords(w) ?? cleanCoef(sheetCoef) ?? 1 }
}

/** { sheetTitle, pages, words, coef } или null, если книги нет в таблице или совпадение неоднозначно. */
export function sheetVolume(title) {
  const n = normTitle(title)
  if (!n || n.length < 3) return null
  const idx = index()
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

/**
 * Дописать книге недостающие страницы / слова на странице / коэффициент из таблицы.
 * Уже введённые данные не трогаем. Возвращает итог: { pages, words, coef, fromSheet }.
 */
export async function ensureBookVolume(db, book) {
  const pages = parseInt(book.pages) || 0
  const words = parseInt(book.words_per_page) || 0
  const coef = book.page_coef != null ? Number(book.page_coef) : null
  if (pages && words) return { pages, words, coef: coef ?? coefForWords(words) ?? 1, fromSheet: false }

  const v = sheetVolume(book.title)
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
