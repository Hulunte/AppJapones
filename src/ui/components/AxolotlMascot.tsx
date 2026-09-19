import './AxolotlMascot.css'

export type AxolotlMascotProps = {
  size?: 'sm' | 'md' | 'lg'
  mood?: 'friendly' | 'encouraging' | 'celebrating' | 'calm'
  decorative?: boolean
}

const accessibleNameByMood: Record<NonNullable<AxolotlMascotProps['mood']>, string> = {
  friendly: 'Mascota ajolote amistosa',
  encouraging: 'Mascota ajolote animándote',
  celebrating: 'Mascota ajolote celebrando',
  calm: 'Mascota ajolote tranquila',
}

/** Ilustración local de la mascota; mantiene sus dimensiones entre estados. */
export function AxolotlMascot({
  size = 'md',
  mood = 'friendly',
  decorative = false,
}: AxolotlMascotProps) {
  const accessibilityProps = decorative
    ? ({ 'aria-hidden': true } as const)
    : ({ role: 'img', 'aria-label': accessibleNameByMood[mood] } as const)

  return (
    <svg
      className={`axolotl-mascot axolotl-mascot--${size} axolotl-mascot--${mood}`}
      viewBox="0 0 200 180"
      xmlns="http://www.w3.org/2000/svg"
      data-size={size}
      data-mood={mood}
      {...accessibilityProps}
    >
      <g className="axolotl-mascot__confetti">
        <path d="M35 23l6 8" />
        <path d="M165 23l-6 8" />
        <path d="M69 13l2 10" />
        <path d="M131 13l-2 10" />
        <circle cx="22" cy="53" r="3" />
        <circle cx="178" cy="53" r="3" />
      </g>

      <g className="axolotl-mascot__gills axolotl-mascot__gills--left">
        <path d="M57 62C35 47 29 32 32 22" />
        <path d="M54 72C28 68 18 56 15 45" />
        <path d="M57 82C34 90 22 87 14 79" />
      </g>
      <g className="axolotl-mascot__gills axolotl-mascot__gills--right">
        <path d="M143 62c22-15 28-30 25-40" />
        <path d="M146 72c26-4 36-16 39-27" />
        <path d="M143 82c23 8 35 5 43-3" />
      </g>

      <path
        className="axolotl-mascot__tail"
        d="M124 124c31-2 51 10 48 28-3 16-26 17-37 5 15 1 20-8 10-14-7-5-17-4-25-1"
      />
      <ellipse className="axolotl-mascot__body" cx="100" cy="128" rx="42" ry="38" />
      <path className="axolotl-mascot__belly" d="M77 130c4-15 14-23 23-23s19 8 23 23c4 16-5 29-23 29s-27-13-23-29Z" />

      <g className="axolotl-mascot__arm axolotl-mascot__arm--left">
        <path d="M69 123c-13 7-18 19-13 28" />
        <path d="M56 151l-8 1m8-1-5 7m5-7 2 8" />
      </g>
      <g className="axolotl-mascot__arm axolotl-mascot__arm--right">
        <path d="M131 123c13 7 18 19 13 28" />
        <path d="M144 151l8 1m-8-1 5 7m-5-7-2 8" />
      </g>

      <path className="axolotl-mascot__head" d="M52 74c0-31 20-50 48-50s48 19 48 50c0 29-19 48-48 48S52 103 52 74Z" />
      <ellipse className="axolotl-mascot__cheek" cx="69" cy="89" rx="10" ry="6" />
      <ellipse className="axolotl-mascot__cheek" cx="131" cy="89" rx="10" ry="6" />

      <g className="axolotl-mascot__face">
        <path className="axolotl-mascot__eye axolotl-mascot__eye--left" d="M75 70c0-5 3-8 7-8s7 3 7 8" />
        <path className="axolotl-mascot__eye axolotl-mascot__eye--right" d="M111 70c0-5 3-8 7-8s7 3 7 8" />
        <circle className="axolotl-mascot__pupil axolotl-mascot__pupil--left" cx="82" cy="70" r="5" />
        <circle className="axolotl-mascot__pupil axolotl-mascot__pupil--right" cx="118" cy="70" r="5" />
        <path className="axolotl-mascot__mouth" d="M86 89c8 8 20 8 28 0" />
      </g>
    </svg>
  )
}
