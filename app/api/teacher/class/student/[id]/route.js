import { NextResponse } from 'next/server'
import pool from '../../../../../../lib/db'
import { requireAuth } from '../../../../../../lib/auth'
import { approvedTeacher } from '../../../../../../lib/teachers'
import { MONTH_START } from '../../../../../../lib/seasons'

/**
 * GET /api/teacher/class/student/:id — чтение одного ученика: книги, отзывы, монеты.
 * Только для ученика из класса, где учитель — классный руководитель.
 */
export async function GET(req, { params }) {
  const guard = await requireAuth(req, ['teacher'])
  if (!guard.ok) return guard.response
  const { teacher, error, status } = await approvedTeacher(pool, guard.payload.id)
  if (error) return NextResponse.json({ error }, { status })
  const { id } = await params
  const studentId = parseInt(id, 10)
  if (!Number.isFinite(studentId)) return NextResponse.json({ error: 'Ученик не найден' }, { status: 404 })

  try {
    const u = await pool.query(`SELECT id, name, class_name, avatar_url FROM users WHERE id = $1 AND role = 'student'`, [studentId])
    const st = u.rows[0]
    if (!st) return NextResponse.json({ error: 'Ученик не найден' }, { status: 404 })
    if (!teacher.class_name || st.class_name !== teacher.class_name) {
      return NextResponse.json({ error: 'Подробности доступны только по вашему классу' }, { status: 403 })
    }

    const [books, reviews, coins] = await Promise.all([
      pool.query(`
        SELECT b.id, b.status, b.borrowed_at, b.due_date, b.returned_at, b.own_book,
               bk.id AS book_id, bk.title, bk.author, bk.cover_url,
               r.status AS review_status
          FROM borrows b JOIN books bk ON bk.id = b.book_id
          LEFT JOIN book_reviews r ON r.borrow_id = b.id
         WHERE b.user_id = $1 AND b.status <> 'cancelled'
         ORDER BY b.borrowed_at DESC LIMIT 100`, [studentId]),
      pool.query(`
        SELECT r.id, r.rating, r.content, r.status, r.review_note, r.created_at, r.reviewed_at,
               bk.title, bk.cover_url,
               (SELECT COALESCE(SUM(p.points), 0) FROM user_points p WHERE p.borrow_id = r.borrow_id AND p.points > 0)::int AS coins
          FROM book_reviews r JOIN books bk ON bk.id = r.book_id
         WHERE r.user_id = $1
         ORDER BY r.created_at DESC LIMIT 50`, [studentId]),
      pool.query(`
        SELECT COALESCE(SUM(points), 0)::int AS total,
               COALESCE(SUM(points) FILTER (WHERE created_at >= ${MONTH_START}), 0)::int AS month
          FROM user_points WHERE user_id = $1`, [studentId])
    ])
    return NextResponse.json({ student: st, books: books.rows, reviews: reviews.rows, coins: coins.rows[0] })
  } catch (e) {
    console.error('[teacher/class/student]', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить ученика' }, { status: 500 })
  }
}
