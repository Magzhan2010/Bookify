import { literata, onest } from '../lib/fonts'
import Landing from '../components/landing/Landing'
import { landingBooks, landingFeed } from '../lib/landing'

// Обложки и лента пересобираются раз в 5 минут; лента дальше обновляется в браузере
export const revalidate = 300

async function load() {
  // Для стены обложек берём больше книг, чтобы обложки не повторялись
  const [wall, feed] = await Promise.all([
    landingBooks(60).catch(e => { console.error('[landing] books', e.message); return [] }),
    landingFeed(8).catch(e => { console.error('[landing] feed', e.message); return [] })
  ])
  return { books: wall.slice(0, 20), wall, feed }
}

export default async function LandingPage() {
  const { books, wall, feed } = await load()
  return <Landing books={books} wall={wall} feed={feed} fontClass={`${literata.variable} ${onest.variable}`} />
}
