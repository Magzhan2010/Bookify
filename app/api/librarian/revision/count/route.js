import { NextResponse } from 'next/server'
import pool from '../../../../../lib/db'
import { requireAuth } from '../../../../../lib/auth'
import { activeRevision } from '../../../../../lib/revision'

/**
 * Пересчёт фонда во время ревизии.
 * Для каждой книги: всего экземпляров, сколько сейчас вне библиотеки (на руках и не сданы на ревизию),
 * сколько должно стоять на полке, и сколько насчитали. Разница — пропавшие или лишние экземпляры.
 * GET — список. POST { bookId, counted } — сохранить пересчёт (counted: null — сбросить).
 */
export async function GET(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response
  try {
    const rev = await activeRevision(pool)
    if (!rev) return NextResponse.json({ books: [] })
    const r = await pool.query(`
      SELECT bk.id, bk.title, bk.author, bk.cover_url, bk.total_copies,
             COALESCE(away.n, 0)::int AS away,
             rc.counted, rc.counted_at, u.name AS counted_by
        FROM books bk
        LEFT JOIN (
          SELECT b.book_id, COUNT(*) AS n FROM borrows b
           WHERE b.status = 'active' AND NOT b.own_book
             AND NOT EXISTS (SELECT 1 FROM revision_items ri WHERE ri.borrow_id = b.id AND ri.revision_id = $1 AND ri.status = 'in')
           GROUP BY b.book_id
        ) away ON away.book_id = bk.id
        LEFT JOIN revision_counts rc ON rc.revision_id = $1 AND rc.book_id = bk.id
        LEFT JOIN users u ON u.id = rc.counted_by
       WHERE bk.archived_at IS NULL AND bk.owner_id IS NULL
       ORDER BY bk.title`, [rev.id])
    return NextResponse.json({
      books: r.rows.map(b => ({ ...b, expected: Math.max(0, b.total_copies - b.away) }))
    })
  } catch (e) {
    console.error('[revision count GET]', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить фонд' }, { status: 500 })
  }
}

export async function POST(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response
  const { bookId, counted } = await req.json().catch(() => ({}))
  const id = Number(bookId)
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'Не указана книга' }, { status: 400 })
  try {
    const rev = await activeRevision(pool)
    if (!rev) return NextResponse.json({ error: 'Ревизия не идёт' }, { status: 409 })
    if (counted === null || counted === '') {
      await pool.query('DELETE FROM revision_counts WHERE revision_id = $1 AND book_id = $2', [rev.id, id])
      return NextResponse.json({ ok: true, counted: null })
    }
    const n = Number(counted)
    if (!Number.isInteger(n) || n < 0 || n > 10000) return NextResponse.json({ error: 'Число от 0' }, { status: 400 })
    await pool.query(`
      INSERT INTO revision_counts (revision_id, book_id, counted, counted_by) VALUES ($1, $2, $3, $4)
      ON CONFLICT (revision_id, book_id) DO UPDATE SET counted = EXCLUDED.counted, counted_by = EXCLUDED.counted_by, counted_at = NOW()`,
      [rev.id, id, n, guard.payload.id])
    return NextResponse.json({ ok: true, counted: n })
  } catch (e) {
    console.error('[revision count POST]', e.message)
    return NextResponse.json({ error: 'Не удалось сохранить' }, { status: 500 })
  }
}
