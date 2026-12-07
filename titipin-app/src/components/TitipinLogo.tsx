import { useId } from 'react'

interface TitipinLogoProps {
  size?: number
  className?: string
  variant?: 'icon' | 'glyph'
}

export function TitipinLogo({
  size = 40,
  className = '',
  variant = 'icon',
}: TitipinLogoProps) {
  const uid = useId().replace(/:/g, '')
  const bgId = `titipin-bg-${uid}`
  const mintId = `titipin-mint-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Titipin Logo"
    >
      <defs>
        <linearGradient id={bgId} x1="10" y1="8" x2="90" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B956" />
          <stop offset="52%" stopColor="#0B8F49" />
          <stop offset="100%" stopColor="#084F28" />
        </linearGradient>
        <linearGradient id={mintId} x1="60" y1="52" x2="68" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B7F7D8" />
          <stop offset="100%" stopColor="#7EE8B7" />
        </linearGradient>
      </defs>

      {variant === 'icon' && (
        <rect width="100" height="100" rx="22" fill={`url(#${bgId})`} />
      )}

      {/* Outer smart locker door frame */}
      <rect
        x="26.5"
        y="21"
        width="47"
        height="58"
        rx="7.5"
        stroke="#FFFFFF"
        strokeWidth="5"
      />

      {/* Bold rounded T monogram */}
      <rect x="34" y="30.8" width="32" height="9" rx="3" fill="#FFFFFF" />
      <rect x="45.5" y="33.8" width="9" height="35.7" rx="3" fill="#FFFFFF" />

      {/* Pill-shaped smart digital locker latch */}
      <rect
        x="61.1"
        y="46.6"
        width="6.4"
        height="14.6"
        rx="3.2"
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />
      <rect
        x="60.4"
        y="52.6"
        width="7.8"
        height="9.2"
        rx="3.9"
        fill={`url(#${mintId})`}
      />
    </svg>
  )
}
