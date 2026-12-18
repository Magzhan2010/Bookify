/**
 * Ревизия библиотеки: ученики сдают все книги, что у них на руках (даже недочитанные),
 * библиотека отмечает, что пришло, пересчитывает фонд и потом возвращает книги ученикам.
 * Выдача (borrow) всё это время остаётся открытой — монеты, отзывы и «прочитанное» не трогаем.
 */

export async function activeRevision(db) {
  const r = await db.query(`SELECT * FROM revisions WHERE status = 'active' ORDER BY id DESC LIMIT 1`)
  return r.rows[0] || null
}

/** Книгу вернули обычным способом во время ревизии — убираем её из ревизии как «закрытую». */
export async function syncClosed(db, revisionId) {
  await db.query(
    `UPDATE revision_items ri SET status = 'closed'
       FROM borrows b
      WHERE ri.revision_id = $1 AND ri.borrow_id = b.id
        AND ri.status IN ('out', 'in') AND b.status <> 'active'`, [revisionId])
}
