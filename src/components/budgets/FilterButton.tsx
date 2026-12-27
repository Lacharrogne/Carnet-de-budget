export function FilterButton({
  label,
  isActive,
  onClick,
}: {
  label: string
  isActive: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={`pop-choice px-5 py-3 text-left text-sm ${isActive ? 'is-active' : ''}`}
    >
      {label}
    </button>
  )
}
