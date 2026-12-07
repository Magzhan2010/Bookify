import { NextResponse } from 'next/server'
import { landingFeed } from '../../../../lib/landing'

/** Живая лента для главной: события библиотеки, только класс и книга. Кэш 30 секунд. */
export async function GET() {
  try {
    const events = await landingFeed(8)
    return NextResponse.json({ events }, {
      headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' }
    })
  } catch (e) {
    console.error('[public/feed]', e.message)
    return NextResponse.json({ events: [] })
  }
}
