import StudentShell from '../../components/game/StudentShell'
import { literata, onest } from '../../lib/fonts'

/**
 * Общий макет ученического раздела: каталог, профиль, книги, магазин,
 * лидеры и правила. Меню не перерисовывается при переходах между ними.
 * «Бумажный» стиль главной: Literata для книг и заголовков, Onest для интерфейса.
 */
export default function StudentLayout({ children }) {
  return (
    <div className={`${literata.variable} ${onest.variable} cabinet-paper min-h-screen`}>
      <StudentShell>{children}</StudentShell>
    </div>
  )
}
