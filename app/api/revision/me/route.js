import { NextResponse } from 'next/server'
import pool from '../../../../lib/db'
import { requireAuth } from '../../../../lib/auth'
import { activeRevision, syncClosed } from '../../../../lib/revision'

/** Ученику: идёт ли ревизия и какие его книги ещё нужно сдать. */
export async function GET(req) {
  const guard = await requireAuth(req, ['student', 'teacher', 'librarian'])
  if (!guard.ok) return guard.response
  try {
    const rev = await activeRevision(pool)
    if (!rev) return NextResponse.json({ revision: null })
    await syncClosed(pool, rev.id)
    const r = await pool.query(`
      SELECT ri.id, ri.status, bk.title, bk.cover_url
        FROM revision_items ri JOIN books bk ON bk.id = ri.book_id
       WHERE ri.revision_id = $1 AND ri.user_id = $2 AND ri.status IN ('out', 'in')
       ORDER BY ri.status DESC, bk.title`, [rev.id, guard.payload.id])
    return NextResponse.json({ revision: { id: rev.id, title: rev.title, started_at: rev.started_at }, items: r.rows })
  } catch (e) {
    console.error('[revision me]', e.message)
    return NextResponse.json({ revision: null })
  }
}
