import { NextResponse } from 'next/server'
import pool from '../../../../lib/db'
import { requireAuth } from '../../../../lib/auth'
import { notifyMany } from '../../../../lib/notify'
import { normalizeClass } from '../../../../lib/classes'
import { activeRevision, syncClosed } from '../../../../lib/revision'

/**
 * GET — текущая ревизия: все книги, которые были на руках при её начале, со статусом
 *   out (ещё у ученика) · in (сдана) · given_back (возвращена ученику) · closed (возвращена насовсем).
 *   Если ревизии нет — история прошлых.
 * POST { action: 'start', title } — начать (только библиотекарь): снимок всех книг на руках, уведомление ученикам.
 * POST { action: 'finish', giveBackAll } — завершить (только библиотекарь); giveBackAll — сначала вернуть ученикам все сданные.
 */
export async function GET(req) {
  const guard = await requireAuth(req, ['librarian', 'team'])
  if (!guard.ok) return guard.response
  try {
    const rev = await activeRevision(pool)
    const history = (await pool.query(`
      SELECT r.id, r.title, r.started_at, r.finished_at,
             COUNT(ri.id)::int AS total,
             COUNT(ri.id) FILTER (WHERE ri.status = 'out')::int AS never_in
        FROM revisions r LEFT JOIN revision_items ri ON ri.revision_id = r.id
       WHERE r.status = 'finished'
       GROUP BY r.id ORDER BY r.id DESC LIMIT 10`)).rows
    if (!rev) return NextResponse.json({ revision: null, history, me: guard.payload.id })

    await syncClosed(pool, rev.id)
    const items = (await pool.query(`
      SELECT ri.id, ri.status, ri.borrow_id, ri.user_id, ri.book_id, ri.checked_in_at, ri.given_back_at,
             u.name AS student, u.class_name, u.role,
             bk.title, bk.author, bk.cover_url,
             b.due_date
        FROM revision_items ri
        JOIN users u ON u.id = ri.user_id
        JOIN books bk ON bk.id = ri.book_id
        JOIN borrows b ON b.id = ri.borrow_id
       WHERE ri.revision_id = $1
       ORDER BY u.class_name NULLS LAST, u.name, bk.title`, [rev.id])).rows
      .map(i => ({ ...i, class_name: normalizeClass(i.class_name) || (i.role === 'teacher' ? 'Учителя' : 'Без класса') }))

    const stats = { total: items.length, out: 0, in: 0, given_back: 0, closed: 0 }
    for (const i of items) stats[i.status]++
    return NextResponse.json({ revision: rev, items, stats, history, me: guard.payload.id })
  } catch (e) {
    console.error('[revision GET]', e.message)
    return NextResponse.json({ error: 'Не удалось загрузить ревизию' }, { status: 500 })
  }
}

export async function POST(req) {
  const guard = await requireAuth(req, ['librarian'])
  if (!guard.ok) return guard.response
  const { action, title, giveBackAll } = await req.json().catch(() => ({}))
  const me = guard.payload.id

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    if (action === 'start') {
      if (await activeRevision(client)) {
        await client.query('ROLLBACK')
        return NextResponse.json({ error: 'Ревизия уже идёт' }, { status: 409 })
      }
      const name = String(title || '').trim().slice(0, 80) ||
        `Ревизия ${new Date().toLocaleDateString('ru-RU', { month: 'long', year: 'numeric', timeZone: 'Asia/Almaty' })}`
      const rev = (await client.query(
        'INSERT INTO revisions (title, started_by) VALUES ($1, $2) RETURNING *', [name, me])).rows[0]
      const snap = await client.query(`
        INSERT INTO revision_items (revision_id, borrow_id, user_id, book_id)
        SELECT $1, b.id, b.user_id, b.book_id FROM borrows b
         WHERE b.status = 'active' AND NOT b.own_book
        RETURNING user_id`, [rev.id])
      await client.query('COMMIT')
      await notifyMany(pool, snap.rows.map(r => r.user_id), {
        kind: 'revision',
        title: 'Ревизия библиотеки: сдай все книги',
        body: 'Принеси в библиотеку все книги, что у тебя на руках, даже недочитанные. После проверки их вернут тебе, срок сдвинется.',
        link: '/profile',
        dedupeKey: `revision-${rev.id}`
      })
      return NextResponse.json({ revision: rev, total: snap.rowCount })
    }

    if (action === 'finish') {
      const rev = await activeRevision(client)
      if (!rev) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'Ревизии нет' }, { status: 404 }) }
      await syncClosed(client, rev.id)
      const left = (await client.query(`SELECT COUNT(*)::int AS n FROM revision_items WHERE revision_id = $1 AND status = 'in'`, [rev.id])).rows[0].n
      if (left > 0 && !giveBackAll) {
        await client.query('ROLLBACK')
        return NextResponse.json({ error: `В библиотеке ещё ${left} сданных книг — верни их ученикам или прими возврат`, left }, { status: 409 })
      }
      let back = []
      if (left > 0) {
        // Срок сдвигаем на столько, сколько книга пролежала в библиотеке
        back = (await client.query(`
          WITH g AS (
            UPDATE revision_items SET status = 'given_back', given_back_at = NOW(), given_back_by = $2
             WHERE revision_id = $1 AND status = 'in' RETURNING borrow_id, user_id, checked_in_at)
          UPDATE borrows b SET due_date = COALESCE(b.due_date, NOW()) + (NOW() - g.checked_in_at), updated_at = NOW()
            FROM g WHERE b.id = g.borrow_id AND b.status = 'active'
          RETURNING b.user_id`, [rev.id, me])).rows
      }
      await client.query(`UPDATE revisions SET status = 'finished', finished_at = NOW(), finished_by = $2 WHERE id = $1`, [rev.id, me])
      await client.query('COMMIT')
      if (back.length) {
        await notifyMany(pool, back.map(r => r.user_id), {
          kind: 'revision', title: 'Ревизия закончилась — книги снова у тебя',
          body: 'Забери свои книги в библиотеке. Срок возврата сдвинут на дни ревизии.', link: '/profile', dedupeKey: `revision-end-${rev.id}`
        })
      }
      return NextResponse.json({ finished: true, given_back: back.length })
    }

    await client.query('ROLLBACK')
    return NextResponse.json({ error: 'Неизвестное действие' }, { status: 400 })
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[revision POST]', e.message)
    return NextResponse.json({ error: 'Не удалось выполнить действие' }, { status: 500 })
  } finally {
    client.release()
  }
}
