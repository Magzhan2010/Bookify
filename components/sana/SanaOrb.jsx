/**
 * Знак Sana: стеклянная сфера с переливом и белой «страницей».
 * live — перелив медленно вращается (для крупных размеров); в мелких размерах выключено.
 * Глаза моргают: обычное моргание и иногда двойное. Белая страница снизу становится улыбкой.
 * blink={false} — без моргания (глаза остаются открытыми).
 */
export const SANA_GRADIENT = 'conic-gradient(from 30deg, #2B5BFF, #7B5CFF, #FF7AD9, #3DD6F5, #2B5BFF)'

export default function SanaOrb({ size = 32, live = false, glow = false, blink = true, className = '', label }) {
  const big = size >= 64
  // разный сдвиг по времени, чтобы несколько знаков на странице не моргали хором
  const delay = `${-((size * 37) % 70) / 10}s`
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`relative inline-block shrink-0 rounded-full overflow-hidden ${className}`}
      style={{
        width: size,
        height: size,
        background: big ? '#5b6cf5' : SANA_GRADIENT,
        boxShadow: glow ? `0 ${size * 0.15}px ${size * 0.3}px rgba(43,91,255,0.28)` : undefined
      }}
    >
      {big && (
        <span
          className={`absolute ${live ? 'sana-spin' : ''}`}
          style={{ inset: '-20%', background: SANA_GRADIENT, filter: `blur(${Math.round(size * 0.11)}px)` }}
        />
      )}
      <span
        className="absolute inset-0 rounded-full"
        style={{
          background: 'radial-gradient(circle at 30% 24%, rgba(255,255,255,0.88), rgba(255,255,255,0) 34%)',
          boxShadow: `inset -${Math.max(3, size * 0.09)}px -${Math.max(4, size * 0.13)}px ${Math.max(8, size * 0.25)}px rgba(20,24,110,0.45), inset ${size * 0.06}px ${size * 0.06}px ${size * 0.15}px rgba(255,255,255,0.4)`
        }}
      />
      <svg viewBox="0 0 200 200" width={size} height={size} className="absolute inset-0">
        <path d="M26 122 C68 66 112 152 176 88 C154 144 88 166 26 122 Z" fill="#fff" opacity="0.92" />
        <g className={blink ? 'sana-blink' : undefined} style={blink ? { animationDelay: delay } : undefined} fill="#fff">
          <rect x="70" y="46" width="17" height="38" rx="8.5" transform="rotate(8 78.5 65)" />
          <rect x="110" y="42" width="17" height="38" rx="8.5" transform="rotate(8 118.5 61)" />
        </g>
      </svg>
    </span>
  )
}
