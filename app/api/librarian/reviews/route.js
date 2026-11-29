import { NextResponse } from 'next/server'
import pool from '../../../../lib/db'
import { requireAuth } from '../../../../lib/auth'
import { sheetLookup } from '../../../../lib/bookVolume'

/**
 * GET /api/librarian/reviews
 * Все отзывы учеников (библиотекарь).
 * Query: ?status=pending|approved|rejected|all
 */
export async function GET(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') || 'pending'

  // ?counts=1 — сколько отзывов в каждой вкладке истории
  if (searchParams.get('counts')) {
    try {
      const c = await pool.query(
        `SELECT COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
                COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
                COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected
           FROM book_reviews`)
      return NextResponse.json(c.rows[0])
    } catch (err) {
      console.error('Reviews counts error:', err)
      return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 })
    }
  }

  try {
    const where = status === 'all' ? '' : 'WHERE r.status = $1'
    const params = status === 'all' ? [] : [status]

    const result = await pool.query(
      `SELECT r.*,
              u.name AS student_name, u.avatar_url AS student_avatar, u.class_name AS student_class, u.email AS student_email,
              b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover,
              b.pages AS book_pages, b.page_coef AS book_coef, b.words_per_page AS book_words, u.role AS author_role,
              br.borrowed_at, br.returned_at, br.own_book,
              rv.name AS reviewer_name,
              (SELECT COALESCE(SUM(up.points), 0) FROM user_points up
                WHERE up.user_id = u.id AND up.spent = FALSE) AS user_points_total
       FROM book_reviews r
       JOIN users u ON u.id = r.user_id
       JOIN books b ON b.id = r.book_id
       JOIN borrows br ON br.id = r.borrow_id
       LEFT JOIN users rv ON rv.id = r.reviewed_by
       ${where}
       ORDER BY ${status === 'pending' ? 'r.created_at' : 'COALESCE(r.reviewed_at, r.created_at)'} DESC
       LIMIT ${status === 'pending' ? 100 : 400}`,
      params
    )

    // Если у книги нет страниц или слов на странице — подсказываем данные из таблицы команды
    // (при одобрении они сами запишутся в карточку книги)
    const sheetVolume = await sheetLookup()
    const rows = result.rows.map(r => {
      if (parseInt(r.book_pages) && parseInt(r.book_words)) return r
      const v = sheetVolume(r.book_title)
      return v ? { ...r, sheet: v } : r
    })
    return NextResponse.json(rows)
  } catch (err) {
    console.error('Reviews list error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}