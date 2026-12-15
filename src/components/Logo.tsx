/**
 * The Fallow logo: a happy little mound of earth with a sprout growing out
 * of it, on a peach-to-pink tile. (Land left fallow rests, then grows —
 * and Mochi wears the same sprout on its head.) Same art as public/icon.svg.
 */
export function Logo({ size = 40, title }: { size?: number; title?: string }) {
  return (
    <svg
      className="logo"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id="logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe3b3" />
          <stop offset="1" stopColor="#ff9fb8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#logo-bg)" />
      {/* Sprout */}
      <path d="M32 31V18" stroke="#3f8f57" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M32 22c-1-7-7-10-13-9 0 6 5 10 13 9Z" fill="#7cc98a" />
      <path d="M32 19c1-7 7-10 13-9 0 6-5 10-13 9Z" fill="#5fb874" />
      {/* Mound with a face */}
      <path d="M10 52c0-13 10-21 22-21s22 8 22 21Z" fill="#a8704b" />
      <path d="M15 42c3-7 9-10 17-10s14 3 17 10c-5-3-10-4-17-4s-12 1-17 4Z" fill="#c4875c" />
      <circle cx="25.5" cy="44" r="2.4" fill="#3b2420" />
      <circle cx="38.5" cy="44" r="2.4" fill="#3b2420" />
      <circle cx="26.3" cy="43.2" r="0.8" fill="#fff" />
      <circle cx="39.3" cy="43.2" r="0.8" fill="#fff" />
      <ellipse cx="21" cy="47.5" rx="3" ry="1.8" fill="#ff8f9e" opacity="0.8" />
      <ellipse cx="43" cy="47.5" rx="3" ry="1.8" fill="#ff8f9e" opacity="0.8" />
      <path d="M29.5 47.5q2.5 2.4 5 0" stroke="#3b2420" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {/* Sparkle */}
      <path d="M50 9l1.4 3.6L55 14l-3.6 1.4L50 19l-1.4-3.6L45 14l3.6-1.4Z" fill="#fff" opacity="0.9" />
    </svg>
  )
}
