import { NextResponse } from 'next/server'
import pool from '../../../../lib/db'
import { requireAuth } from '../../../../lib/auth'
import { normalizeClass } from '../../../../lib/classes'

/**
 * Что ученики хотят прочитать: книги из всех списков желаний, сгруппированные.
 * Одна и та же книга — по книге каталога, иначе по названию без учёта регистра.
 * Для каждой: сколько человек хотят, средняя позиция в топе, есть ли в библиотеке, из каких классов.
 */
export async function GET(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response
  try {
    const r = await pool.query(`
      SELECT COALESCE('b' || w.book_id::text, 't' || lower(trim(w.title))) AS key,
             MODE() WITHIN GROUP (ORDER BY w.title) AS title,
             MODE() WITHIN GROUP (ORDER BY w.author) AS author,
             MAX(w.book_id) AS book_id,
             COUNT(DISTINCT w.user_id)::int AS people,
             ROUND(AVG(w.position)::numeric, 1)::float AS avg_position,
             COUNT(*) FILTER (WHERE w.position = 1)::int AS first_choice,
             MAX(w.created_at) AS last_at,
             ARRAY_AGG(DISTINCT u.class_name) FILTER (WHERE u.class_name IS NOT NULL) AS classes
        FROM wishlist w
        JOIN users u ON u.id = w.user_id
       GROUP BY 1
       ORDER BY people DESC, avg_position ASC, last_at DESC
       LIMIT 300`)
    const ids = r.rows.map(x => x.book_id).filter(Boolean)
    const books = ids.length
      ? (await pool.query('SELECT id, title, author, cover_url, available_copies, total_copies FROM books WHERE id = ANY($1::int[])', [ids])).rows
      : []
    const byId = Object.fromEntries(books.map(b => [b.id, b]))
    const total = await pool.query('SELECT COUNT(DISTINCT user_id)::int AS n FROM wishlist')
    const items = r.rows.map(x => {
      const b = x.book_id ? byId[x.book_id] : null
      const classes = [...new Set((x.classes || []).map(c => normalizeClass(c)).filter(Boolean))].sort((a, b) => parseInt(a) - parseInt(b))
      return {
        key: x.key,
        title: b?.title || x.title,
        author: b?.author || x.author,
        book_id: x.book_id,
        cover_url: b?.cover_url || null,
        available_copies: b?.available_copies ?? null,
        total_copies: b?.total_copies ?? null,
        people: x.people,
        avg_position: x.avg_position,
        first_choice: x.first_choice,
        classes
      }
    })
    return NextResponse.json({ items, students: total.rows[0].n })
  } catch (e) {
    console.error('[librarian wishlist]', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить список желаний' }, { status: 500 })
  }
}
