import SanaIntro from '../../components/sana/SanaIntro'
import { onest } from '../../lib/fonts'

export const metadata = {
  title: 'Представляем Sana — ИИ-помощник Bookify',
  description: 'Sana знает каталог и правила библиотеки DLS, советует книги и отвечает за пару секунд.'
}

export default function SanaPage() {
  return (
    <div className={onest.variable}>
      <SanaIntro />
    </div>
  )
}
