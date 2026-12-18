import { NextResponse } from 'next/server'
import pool from '../../../../../lib/db'
import { requireAuth } from '../../../../../lib/auth'
import { notify, fmtDate } from '../../../../../lib/notify'
import { activeRevision } from '../../../../../lib/revision'

/**
 * POST { ids: [revision_item id], action }
 *   in        — книга сдана на ревизию
 *   out       — отменить отметку «сдана» (ошиблись)
 *   give_back — вернуть сданную книгу ученику; срок сдвигается на дни, что книга была в библиотеке
 * Библиотекарь и команда. Участник команды не отмечает свои книги.
 */
const FROM = { in: 'out', out: 'in', give_back: 'in' }

export async function POST(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response
  const { ids, action } = await req.json().catch(() => ({}))
  if (!FROM[action]) return NextResponse.json({ error: 'Неизвестное действие' }, { status: 400 })
  const list = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 500)
  if (!list.length) return NextResponse.json({ error: 'Не выбраны книги' }, { status: 400 })
  const me = guard.payload.id
  const isLib = guard.payload.role === 'librarian'

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const rev = await activeRevision(client)
    if (!rev) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'Ревизия не идёт' }, { status: 409 }) }

    const own = isLib ? [] : (await client.query(
      'SELECT id FROM revision_items WHERE revision_id = $1 AND id = ANY($2::int[]) AND user_id = $3', [rev.id, list, me])).rows.map(r => r.id)
    const allowed = list.filter(id => !own.includes(id))

    let rows = []
    if (allowed.length && action === 'in') {
      rows = (await client.query(`
        UPDATE revision_items ri SET status = 'in', checked_in_at = NOW(), checked_in_by = $3
          FROM borrows b
         WHERE ri.revision_id = $1 AND ri.id = ANY($2::int[]) AND ri.status = 'out'
           AND b.id = ri.borrow_id AND b.status = 'active'
        RETURNING ri.id`, [rev.id, allowed, me])).rows
    } else if (allowed.length && action === 'out') {
      rows = (await client.query(`
        UPDATE revision_items SET status = 'out', checked_in_at = NULL, checked_in_by = NULL
         WHERE revision_id = $1 AND id = ANY($2::int[]) AND status = 'in'
        RETURNING id`, [rev.id, allowed])).rows
    } else if (allowed.length && action === 'give_back') {
      rows = (await client.query(`
        WITH g AS (
          UPDATE revision_items SET status = 'given_back', given_back_at = NOW(), given_back_by = $3
           WHERE revision_id = $1 AND id = ANY($2::int[]) AND status = 'in'
          RETURNING id, borrow_id, checked_in_at)
        UPDATE borrows b SET due_date = COALESCE(b.due_date, NOW()) + (NOW() - g.checked_in_at), updated_at = NOW()
          FROM g WHERE b.id = g.borrow_id AND b.status = 'active'
        RETURNING g.id, b.user_id, b.due_date, (SELECT title FROM books WHERE id = b.book_id) AS title`, [rev.id, allowed, me])).rows
    }
    await client.query('COMMIT')

    if (action === 'give_back') {
      for (const r of rows) {
        await notify(pool, r.user_id, {
          kind: 'revision', title: `Книга снова у тебя: ${r.title}`,
          body: r.due_date ? `Срок сдвинут на дни ревизии — теперь до ${fmtDate(r.due_date)}.` : 'Можно читать дальше.',
          link: '/profile', dedupeKey: `revision-back-${rev.id}-${r.id}`
        })
      }
    }
    return NextResponse.json({ done: rows.length, skipped_own: own.length, skipped: allowed.length - rows.length })
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[revision items]', e.message)
    return NextResponse.json({ error: 'Не удалось сохранить' }, { status: 500 })
  } finally {
    client.release()
  }
}
