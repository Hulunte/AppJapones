export type RomajiInputProps = {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  disabled?: boolean
  autoFocus?: boolean
}

/** Campo reutilizable para introducir una lectura en romaji sin transformarla. */
export function RomajiInput({
  value,
  onChange,
  onSubmit,
  disabled = false,
  autoFocus = false,
}: RomajiInputProps) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !disabled) {
      event.preventDefault()
      onSubmit()
    }
  }

  return (
    <>
      <label htmlFor="romaji-input">Escribe la lectura en romaji</label>
      <input
        id="romaji-input"
        type="text"
        value={value}
        inputMode="latin"
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
    </>
  )
}
