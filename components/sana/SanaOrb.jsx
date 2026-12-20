/**
 * Знак Sana: глянцевая фиолетовая сфера со свечением и двумя глазами. Рта нет.
 * live — внутренний свет медленно «дышит» (для крупных размеров).
 * glow — мягкое свечение вокруг сферы.
 * blink={false} — без моргания (глаза остаются открытыми).
 */
export const SANA_VIOLET = '#4B24F2'

export default function SanaOrb({ size = 32, live = false, glow = false, blink = true, className = '', label }) {
  // разный сдвиг по времени, чтобы несколько знаков на странице не моргали хором
  const delay = `${-((size * 37) % 70) / 10}s`
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`relative inline-block shrink-0 rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow: glow ? `0 0 ${size * 0.35}px ${size * 0.06}px rgba(110,80,255,0.5)` : undefined,
        borderRadius: '50%'
      }}
    >
      {/* сфера: насыщенный фиолетовый, снизу справа свет преломляется в стекле */}
      <span
        className="absolute inset-0 rounded-full overflow-hidden"
        style={{
          background: SANA_VIOLET,
          boxShadow: `inset 0 0 0 ${Math.max(1, size * 0.006)}px rgba(255,255,255,0.35), inset ${-size * 0.05}px ${-size * 0.07}px ${size * 0.16}px rgba(214,204,255,0.75)`
        }}
      >
        <span
          className={`absolute rounded-full ${live ? 'sana-breathe' : ''}`}
          style={{
            width: '90%',
            height: '90%',
            right: '-18%',
            bottom: '-22%',
            background: 'radial-gradient(circle, rgba(190,170,255,0.85) 0%, rgba(140,110,255,0.45) 38%, rgba(75,36,242,0) 70%)'
          }}
        />
      </span>
      {/* глаза */}
      <svg viewBox="0 0 200 200" width={size} height={size} className="absolute inset-0" aria-hidden="true">
        <g className={blink ? 'sana-blink' : undefined} style={blink ? { animationDelay: delay } : undefined} fill="#fff">
          <rect x="24" y="58" width="19" height="42" rx="9.5" transform="rotate(8 33.5 79)" />
          <rect x="77" y="58" width="19" height="42" rx="9.5" transform="rotate(8 86.5 79)" />
        </g>
      </svg>
    </span>
  )
}
