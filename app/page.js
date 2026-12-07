import { Literata, Onest } from 'next/font/google'
import Landing from '../components/landing/Landing'
import { landingBooks, landingFeed } from '../lib/landing'

const literata = Literata({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-literata',
  display: 'swap'
})
const onest = Onest({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  variable: '--font-onest',
  display: 'swap'
})

// Обложки и лента пересобираются раз в 5 минут; лента дальше обновляется в браузере
export const revalidate = 300

async function load() {
  const [books, feed] = await Promise.all([
    landingBooks(20).catch(e => { console.error('[landing] books', e.message); return [] }),
    landingFeed(8).catch(e => { console.error('[landing] feed', e.message); return [] })
  ])
  return { books, feed }
}

export default async function LandingPage() {
  const { books, feed } = await load()
  return <Landing books={books} feed={feed} fontClass={`${literata.variable} ${onest.variable}`} />
}
