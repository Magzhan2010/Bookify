/**
 * «Что вам может понравиться» — подборки как в Netflix.
 *
 * Простая формула без ML (её потом можно заменить обученной моделью):
 *   1. Что ученик уже трогал: брал (3), в избранном (2), оценил (5★ +2, 4★ +1, 1–2★ −2),
 *      в «Хочу прочитать» (2), оставил заявку (1).
 *   2. Отсюда любимые жанры и авторы — сумма весов их книг.
 *   3. «Кто читал то же, что ты, читал и это» — книги, которые брали те же ученики.
 *   4. Балл книги = жанр + автор + соседи по чтению + немного популярности и наличия.
 */

export const W = {
  borrow: 3, favorite: 2, wish: 2, request: 1,
  genre: 1.0, author: 0.6, coread: 0.9, popular: 0.25, available: 0.15
}

/** «Психология / Саморазвитие» → ['Психология', 'Саморазвитие'] */
export const genresOf = g => String(g || '').split('/').map(s => s.trim()).filter(Boolean)

const norm = (map) => {
  const max = Math.max(0, ...map.values())
  return max > 0 ? k => (map.get(k) || 0) / max : () => 0
}

/**
 * @param books    все живые книги каталога: { id, title, author, genre, cover_url, available_copies }
 * @param touched  Map<bookId, weight> — интерес ученика к книгам
 * @param read     Set<bookId> — уже брал или заявил: такие не советуем
 * @param coread   Map<bookId, { n, via }> — сколько «соседей по чтению» брали книгу и через какую книгу
 * @param popularity Map<bookId, readers>
 */
export function scoreBooks({ books, touched, read, coread, popularity }) {
  const byId = new Map(books.map(b => [b.id, b]))
  const genre = new Map()
  const author = new Map()
  for (const [id, w] of touched) {
    const b = byId.get(id)
    if (!b || w <= 0) continue
    for (const g of genresOf(b.genre)) genre.set(g, (genre.get(g) || 0) + w)
    if (b.author) author.set(b.author, (author.get(b.author) || 0) + w)
  }
  const gN = norm(genre), aN = norm(author)
  const cN = norm(new Map([...coread].map(([k, v]) => [k, v.n])))
  const maxPop = Math.max(1, ...popularity.values())

  const scored = []
  for (const b of books) {
    if (read.has(b.id)) continue
    const gs = genresOf(b.genre)
    const gBest = gs.reduce((best, g) => (gN(g) > gN(best || '') ? g : best), null)
    const parts = {
      genre: gBest ? gN(gBest) : 0,
      author: aN(b.author),
      coread: cN(b.id),
      popular: Math.log1p(popularity.get(b.id) || 0) / Math.log1p(maxPop),
      available: (b.available_copies || 0) > 0 ? 1 : 0
    }
    const score = W.genre * parts.genre + W.author * parts.author + W.coread * parts.coread +
      W.popular * parts.popular + W.available * parts.available

    // Причина — самый весомый вклад, как подписи у Netflix
    let reason = 'Популярно в школе'
    const contrib = [
      ['coread', W.coread * parts.coread],
      ['author', W.author * parts.author],
      ['genre', W.genre * parts.genre]
    ].sort((x, y) => y[1] - x[1])[0]
    if (contrib[1] > 0.15) {
      if (contrib[0] === 'coread') reason = `Читали те, кто читал «${coread.get(b.id).via}»`
      else if (contrib[0] === 'author') reason = `Автор, которого вы читали`
      else reason = gBest
    }
    scored.push({ book: b, score, reason, genre: gBest, parts })
  }
  return { scored: scored.sort((x, y) => y.score - x.score), topGenres: [...genre].sort((x, y) => y[1] - x[1]).map(([g]) => g) }
}

export const card = (s, reason) => ({
  id: s.book.id,
  title: s.book.title,
  author: s.book.author,
  cover_url: s.book.cover_url,
  available: (s.book.available_copies || 0) > 0,
  reason: reason ?? s.reason
})
