import pool, { ensureSchema } from './db'
import { tierForBook, BONUSES } from './points'
import { normalizeClass } from './classes'

/**
 * Данные для публичной главной. Только книги и классы — ни имён, ни текстов отзывов.
 */

/** Популярные книги каталога с настоящими обложками. */
export async function landingBooks(limit = 20) {
  await ensureSchema()
  const r = await pool.query(
    `SELECT b.id, b.title, b.author, b.genre, b.cover_url, b.pages, b.page_coef,
            COALESCE(x.n, 0)::int AS readers
       FROM books b
       LEFT JOIN (
         SELECT book_id, COUNT(DISTINCT user_id) AS n
           FROM borrows WHERE status <> 'cancelled'
          GROUP BY book_id
       ) x ON x.book_id = b.id
      WHERE b.archived_at IS NULL AND b.owner_id IS NULL AND b.cover_url LIKE 'https://%'
      ORDER BY COALESCE(x.n, 0) DESC, b.id DESC
      LIMIT $1`,
    [limit]
  )
  return r.rows.map(b => {
    const tier = tierForBook(b.pages, b.page_coef)
    return {
      id: b.id,
      title: b.title,
      author: b.author || '',
      genre: (b.genre || '').split('/')[0].trim(),
      cover: b.cover_url,
      pages: b.pages || null,
      readers: b.readers,
      coins: tier ? tier.points + BONUSES.review.points : null
    }
  })
}

/** Кто это сделал — только класс. */
function who(role, cls) {
  if (role === 'teacher') return 'Учитель'
  // Класс приводим к виду «9» / «9А»; если записан неверно (например, «1») — не показываем его
  const c = normalizeClass(cls)
  if (!c) return 'Ученик'
  return /^\d+$/.test(c) ? `${c} класс` : c
}

/** Последние события библиотеки: взял книгу, вернул, отзыв одобрен. */
export async function landingFeed(limit = 8) {
  await ensureSchema()
  const r = await pool.query(
    `SELECT * FROM (
       SELECT 'took' AS kind, br.borrowed_at AS at, u.role, u.class_name,
              bk.id AS book_id, bk.title, bk.cover_url, NULL::int AS coins
         FROM borrows br
         JOIN users u ON u.id = br.user_id
         JOIN books bk ON bk.id = br.book_id
        WHERE br.status <> 'cancelled' AND u.role IN ('student', 'teacher')
          AND bk.owner_id IS NULL AND br.borrowed_at IS NOT NULL
       UNION ALL
       SELECT 'returned', br.returned_at, u.role, u.class_name,
              bk.id, bk.title, bk.cover_url, NULL
         FROM borrows br
         JOIN users u ON u.id = br.user_id
         JOIN books bk ON bk.id = br.book_id
        WHERE br.returned_at IS NOT NULL AND u.role IN ('student', 'teacher')
          AND bk.owner_id IS NULL
       UNION ALL
       SELECT 'approved', rv.reviewed_at, u.role, u.class_name,
              bk.id, bk.title, bk.cover_url,
              (SELECT COALESCE(SUM(p.points), 0) FROM user_points p
                WHERE p.borrow_id = rv.borrow_id AND p.points > 0)::int
         FROM book_reviews rv
         JOIN users u ON u.id = rv.user_id
         JOIN books bk ON bk.id = rv.book_id
        WHERE rv.status = 'approved' AND rv.reviewed_at IS NOT NULL
          AND u.role IN ('student', 'teacher')
     ) e
     WHERE e.at <= NOW()
     ORDER BY e.at DESC
     LIMIT $1`,
    [limit]
  )
  return r.rows.map(e => ({
    id: `${e.kind}-${e.book_id}-${new Date(e.at).getTime()}`,
    kind: e.kind,
    at: new Date(e.at).toISOString(),
    who: who(e.role, e.class_name),
    title: e.title,
    cover: (e.cover_url || '').startsWith('https://') ? e.cover_url : null,
    coins: e.coins || null
  }))
}
