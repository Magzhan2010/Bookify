import { NextResponse } from 'next/server'
import pool from '../../../lib/db'
import { requireAuth } from '../../../lib/auth'
import { W, scoreBooks, card, genresOf } from '../../../lib/forYou'
import { normalizeClass } from '../../../lib/classes'

const ROW = 14

/**
 * GET /api/for-you — полки «как в Netflix» для каталога:
 *   «Что вам может понравиться», «Потому что вы читали «X»», «Вам нравится: жанр».
 * Если ученик ещё ничего не читал — популярное в его классе и в школе.
 */
export async function GET(req) {
  const guard = await requireAuth(req)
  if (!guard.ok) return guard.response
  const userId = guard.payload.id

  try {
    const [books, borrows, favs, ratings, wish, reqs, pop, me] = await Promise.all([
      pool.query(`SELECT id, title, author, genre, cover_url, available_copies
                    FROM books WHERE archived_at IS NULL AND owner_id IS NULL`),
      pool.query(`SELECT book_id, MAX(borrowed_at) AS at FROM borrows
                   WHERE user_id = $1 AND status <> 'cancelled' GROUP BY book_id`, [userId]),
      pool.query(`SELECT book_id FROM favorites WHERE user_id = $1`, [userId]),
      pool.query(`SELECT book_id, value FROM book_ratings WHERE user_id = $1`, [userId]),
      pool.query(`SELECT book_id FROM wishlist WHERE user_id = $1 AND book_id IS NOT NULL`, [userId]),
      pool.query(`SELECT DISTINCT book_id FROM book_requests WHERE user_id = $1 AND status IN ('pending','approved','fulfilled')`, [userId]),
      pool.query(`SELECT book_id, COUNT(DISTINCT user_id)::int AS n FROM borrows WHERE status <> 'cancelled' GROUP BY book_id`),
      pool.query(`SELECT class_name FROM users WHERE id = $1`, [userId])
    ])

    const touched = new Map()
    const add = (id, w) => touched.set(id, (touched.get(id) || 0) + w)
    borrows.rows.forEach(r => add(r.book_id, W.borrow))
    favs.rows.forEach(r => add(r.book_id, W.favorite))
    wish.rows.forEach(r => add(r.book_id, W.wish))
    reqs.rows.forEach(r => add(r.book_id, W.request))
    ratings.rows.forEach(r => add(r.book_id, r.value >= 5 ? 2 : r.value === 4 ? 1 : r.value <= 2 ? -2 : 0))

    const read = new Set([...borrows.rows.map(r => r.book_id), ...reqs.rows.map(r => r.book_id)])
    const popularity = new Map(pop.rows.map(r => [r.book_id, r.n]))
    const byId = new Map(books.rows.map(b => [b.id, b]))

    // Соседи по чтению: ученики, бравшие мои книги, и что ещё брали они
    const coread = new Map()
    if (borrows.rows.length) {
      const co = await pool.query(
        `WITH mine AS (SELECT DISTINCT book_id FROM borrows WHERE user_id = $1 AND status <> 'cancelled'),
              peers AS (SELECT DISTINCT b.user_id, b.book_id AS via FROM borrows b
                          JOIN mine m ON m.book_id = b.book_id
                         WHERE b.user_id <> $1 AND b.status <> 'cancelled')
         SELECT b.book_id, COUNT(DISTINCT b.user_id)::int AS n, MIN(p.via) AS via
           FROM borrows b JOIN peers p ON p.user_id = b.user_id
          WHERE b.status <> 'cancelled' AND b.book_id NOT IN (SELECT book_id FROM mine)
          GROUP BY b.book_id
          ORDER BY n DESC
          LIMIT 300`,
        [userId]
      )
      co.rows.forEach(r => coread.set(r.book_id, { n: r.n, via: byId.get(r.via)?.title || 'ту же книгу' }))
    }

    const rows = []
    const hasCover = s => !!s.book.cover_url

    // Холодный старт: ученик ещё ничего не брал и не отмечал
    if (touched.size === 0) {
      const cls = normalizeClass(me.rows[0]?.class_name)
      const grade = cls ? cls.replace(/\D/g, '') : null
      if (grade) {
        const g = await pool.query(
          `SELECT b.book_id, COUNT(DISTINCT b.user_id)::int AS n
             FROM borrows b JOIN users u ON u.id = b.user_id
            WHERE b.status <> 'cancelled' AND regexp_replace(COALESCE(u.class_name, ''), '\\D', '', 'g') = $1
            GROUP BY b.book_id ORDER BY n DESC LIMIT ${ROW}`,
          [grade]
        )
        const items = g.rows.map(r => byId.get(r.book_id)).filter(b => b?.cover_url)
          .map(b => card({ book: b }, `Читают в ${grade} классе`))
        if (items.length >= 4) rows.push({ key: 'grade', title: `Популярно в ${grade} классе`, books: items })
      }
      const popular = [...books.rows].filter(b => b.cover_url)
        .sort((a, b) => (popularity.get(b.id) || 0) - (popularity.get(a.id) || 0)).slice(0, ROW)
        .map(b => card({ book: b }, 'Популярно в школе'))
      rows.push({ key: 'popular', title: 'Популярно в школе', books: popular })
      return NextResponse.json({ personal: false, rows })
    }

    const { scored, topGenres } = scoreBooks({ books: books.rows, touched, read, coread, popularity })
    const withCover = scored.filter(hasCover)
    const shown = new Set()

    const main = withCover.slice(0, ROW)
    main.forEach(s => shown.add(s.book.id))
    rows.push({ key: 'for-you', title: 'Что вам может понравиться', books: main.map(s => card(s)) })

    // «Потому что вы читали «X»» — последняя взятая книга, которую не оценили плохо
    const bad = new Set(ratings.rows.filter(r => r.value <= 2).map(r => r.book_id))
    const last = [...borrows.rows].sort((a, b) => new Date(b.at) - new Date(a.at)).find(r => !bad.has(r.book_id) && byId.get(r.book_id))
    if (last) {
      const anchor = byId.get(last.book_id)
      const ag = new Set(genresOf(anchor.genre))
      const because = withCover
        .filter(s => !shown.has(s.book.id) && (genresOf(s.book.genre).some(g => ag.has(g)) || s.book.author === anchor.author || coread.get(s.book.id)?.via === anchor.title))
        .slice(0, ROW)
      if (because.length >= 4) {
        because.forEach(s => shown.add(s.book.id))
        rows.push({ key: 'because', title: `Потому что вы читали «${anchor.title}»`, books: because.map(s => card(s, s.genre || s.reason)) })
      }
    }

    // «Вам нравится: жанр» — по любимому жанру, самые популярные
    for (const g of topGenres.slice(0, 2)) {
      const inGenre = withCover
        .filter(s => !shown.has(s.book.id) && genresOf(s.book.genre).includes(g))
        .sort((x, y) => (popularity.get(y.book.id) || 0) - (popularity.get(x.book.id) || 0))
        .slice(0, ROW)
      if (inGenre.length >= 4) {
        inGenre.forEach(s => shown.add(s.book.id))
        rows.push({ key: `genre-${g}`, title: `Вам нравится: ${g}`, books: inGenre.map(s => card(s, g)) })
      }
    }

    return NextResponse.json({ personal: true, rows })
  } catch (e) {
    console.error('[for-you]', e)
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 })
  }
}
