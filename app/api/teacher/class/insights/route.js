import { NextResponse } from 'next/server'
import pool from '../../../../../lib/db'
import { requireAuth } from '../../../../../lib/auth'
import { approvedTeacher } from '../../../../../lib/teachers'

/**
 * GET /api/teacher/class/insights — подробная активность СВОЕГО класса для классного руководителя:
 * лента событий, активность по неделям, что читают сейчас, жанры, кому нужно внимание.
 * Чужие классы — только общая сводка из /api/teacher/class.
 */
export async function GET(req) {
  const guard = await requireAuth(req, ['teacher'])
  if (!guard.ok) return guard.response
  const { teacher, error, status } = await approvedTeacher(pool, guard.payload.id)
  if (error) return NextResponse.json({ error }, { status })
  const cls = (teacher.class_name || '').trim()
  if (!cls) return NextResponse.json({ error: 'Вы не назначены классным руководителем. Попросите библиотекаря указать ваш класс.' }, { status: 403 })

  try {
    const [feed, weekly, now, genres, overdue, pending, inactive] = await Promise.all([
      pool.query(`
        SELECT * FROM (
          SELECT 'took' AS kind, b.borrowed_at AS at, u.id AS user_id, u.name, bk.title, bk.cover_url, NULL::int AS coins, NULL::text AS note
            FROM borrows b JOIN users u ON u.id = b.user_id JOIN books bk ON bk.id = b.book_id
           WHERE u.role = 'student' AND u.class_name = $1 AND b.status <> 'cancelled' AND b.borrowed_at IS NOT NULL
          UNION ALL
          SELECT 'returned', b.returned_at, u.id, u.name, bk.title, bk.cover_url, NULL, NULL
            FROM borrows b JOIN users u ON u.id = b.user_id JOIN books bk ON bk.id = b.book_id
           WHERE u.role = 'student' AND u.class_name = $1 AND b.returned_at IS NOT NULL
          UNION ALL
          SELECT 'review_sent', r.created_at, u.id, u.name, bk.title, bk.cover_url, NULL, NULL
            FROM book_reviews r JOIN users u ON u.id = r.user_id JOIN books bk ON bk.id = r.book_id
           WHERE u.role = 'student' AND u.class_name = $1
          UNION ALL
          SELECT CASE WHEN r.status = 'approved' THEN 'review_ok' ELSE 'review_back' END, r.reviewed_at, u.id, u.name, bk.title, bk.cover_url,
                 CASE WHEN r.status = 'approved' THEN (SELECT COALESCE(SUM(p.points), 0) FROM user_points p WHERE p.borrow_id = r.borrow_id AND p.points > 0)::int END,
                 r.review_note
            FROM book_reviews r JOIN users u ON u.id = r.user_id JOIN books bk ON bk.id = r.book_id
           WHERE u.role = 'student' AND u.class_name = $1 AND r.status IN ('approved', 'rejected') AND r.reviewed_at IS NOT NULL
        ) e WHERE e.at <= NOW() ORDER BY e.at DESC LIMIT 40`, [cls]),

      // 8 недель: сколько взяли, прочитали (вернули) и сколько отзывов отправили
      pool.query(`
        WITH w AS (SELECT generate_series(date_trunc('week', NOW()) - interval '7 weeks', date_trunc('week', NOW()), interval '1 week') AS wk)
        SELECT w.wk,
          (SELECT COUNT(*) FROM borrows b JOIN users u ON u.id = b.user_id
            WHERE u.role = 'student' AND u.class_name = $1 AND b.status <> 'cancelled'
              AND b.borrowed_at >= w.wk AND b.borrowed_at < w.wk + interval '1 week')::int AS took,
          (SELECT COUNT(*) FROM borrows b JOIN users u ON u.id = b.user_id
            WHERE u.role = 'student' AND u.class_name = $1
              AND b.returned_at >= w.wk AND b.returned_at < w.wk + interval '1 week')::int AS finished,
          (SELECT COUNT(*) FROM book_reviews r JOIN users u ON u.id = r.user_id
            WHERE u.role = 'student' AND u.class_name = $1
              AND r.created_at >= w.wk AND r.created_at < w.wk + interval '1 week')::int AS reviews
        FROM w ORDER BY w.wk`, [cls]),

      pool.query(`
        SELECT u.id AS user_id, u.name, bk.id AS book_id, bk.title, bk.author, bk.cover_url, b.borrowed_at, b.due_date
          FROM borrows b JOIN users u ON u.id = b.user_id JOIN books bk ON bk.id = b.book_id
         WHERE u.role = 'student' AND u.class_name = $1 AND b.status = 'active'
         ORDER BY b.borrowed_at DESC LIMIT 60`, [cls]),

      pool.query(`
        SELECT TRIM(SPLIT_PART(COALESCE(NULLIF(bk.genre, ''), 'Без жанра'), '/', 1)) AS genre, COUNT(*)::int AS n
          FROM borrows b JOIN users u ON u.id = b.user_id JOIN books bk ON bk.id = b.book_id
         WHERE u.role = 'student' AND u.class_name = $1 AND b.status <> 'cancelled'
         GROUP BY 1 ORDER BY n DESC LIMIT 6`, [cls]),

      pool.query(`
        SELECT u.id AS user_id, u.name, bk.title, b.due_date,
               GREATEST(1, EXTRACT(DAY FROM NOW() - b.due_date))::int AS days
          FROM borrows b JOIN users u ON u.id = b.user_id JOIN books bk ON bk.id = b.book_id
         WHERE u.role = 'student' AND u.class_name = $1 AND b.status = 'active' AND b.due_date < NOW()
         ORDER BY b.due_date`, [cls]),

      pool.query(`
        SELECT u.id AS user_id, u.name, bk.title, r.created_at
          FROM book_reviews r JOIN users u ON u.id = r.user_id JOIN books bk ON bk.id = r.book_id
         WHERE u.role = 'student' AND u.class_name = $1 AND r.status = 'pending'
         ORDER BY r.created_at`, [cls]),

      // кто давно ничего не брал (или не брал никогда)
      pool.query(`
        SELECT u.id AS user_id, u.name, MAX(b.borrowed_at) AS last_at
          FROM users u LEFT JOIN borrows b ON b.user_id = u.id AND b.status <> 'cancelled'
         WHERE u.role = 'student' AND u.class_name = $1
         GROUP BY u.id, u.name
        HAVING MAX(b.borrowed_at) IS NULL OR MAX(b.borrowed_at) < NOW() - interval '30 days'
         ORDER BY MAX(b.borrowed_at) NULLS FIRST, u.name`, [cls])
    ])

    return NextResponse.json({
      class_name: cls,
      feed: feed.rows,
      weekly: weekly.rows,
      reading_now: now.rows,
      genres: genres.rows,
      attention: { overdue: overdue.rows, pending: pending.rows, inactive: inactive.rows }
    })
  } catch (e) {
    console.error('[teacher/class/insights]', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить активность класса' }, { status: 500 })
  }
}
