import { Literata, Onest } from 'next/font/google'

const literata = Literata({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600'], variable: '--font-literata', display: 'swap' })
const onest = Onest({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600', '700'], variable: '--font-onest', display: 'swap' })

export const metadata = { title: 'Quiz Books — Bookify' }

/** Экран квиза для проектора: без меню кабинета, свои шрифты. */
export default function QuizLayout({ children }) {
  return <div className={`${literata.variable} ${onest.variable}`}>{children}</div>
}
