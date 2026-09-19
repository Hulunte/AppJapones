import type { ButtonHTMLAttributes, ReactNode } from 'react'
import './ReusableComponents.css'

export type PrimaryButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  children: ReactNode
  loading?: boolean
  loadingLabel?: string
}

/** Acción primaria nativa con estados visuales y accesibles consistentes. */
export function PrimaryButton({
  children,
  loading = false,
  loadingLabel = 'Cargando…',
  disabled = false,
  className,
  type = 'button',
  ...buttonProps
}: PrimaryButtonProps) {
  const classes = ['primary-button', className].filter(Boolean).join(' ')

  return (
    <button
      {...buttonProps}
      className={classes}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
    >
      {loading ? (
        <>
          <span className="primary-button__spinner" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </>
      ) : children}
    </button>
  )
}
