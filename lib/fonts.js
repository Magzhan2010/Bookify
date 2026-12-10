import { Literata, Onest } from 'next/font/google'

/** Шрифты «бумажного» стиля: главная и кабинет ученика. Literata — книги и цифры, Onest — интерфейс. */
export const literata = Literata({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-literata',
  display: 'swap'
})
export const onest = Onest({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  variable: '--font-onest',
  display: 'swap'
})
