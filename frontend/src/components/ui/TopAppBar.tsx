import { HTMLAttributes, ReactNode } from 'react'

interface TopAppBarProps extends HTMLAttributes<HTMLElement> {
  title: string
  leadingIcon?: ReactNode
  leadingLabel?: string
  onLeadingClick?: () => void
  actions?: ReactNode
}

export function TopAppBar({
  title,
  leadingIcon,
  leadingLabel = 'Back',
  onLeadingClick,
  actions,
  className = '',
  ...props
}: TopAppBarProps) {
  return (
    <header
      className={`flex h-16 w-full items-center gap-1 bg-md3-surface px-1 text-md3-on-surface ${className}`}
      {...props}
    >
      {leadingIcon && (
        <button
          type="button"
          aria-label={leadingLabel}
          onClick={onLeadingClick}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-md3-on-surface transition-colors hover:bg-md3-on-surface/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          {leadingIcon}
        </button>
      )}
      <h1 className="min-w-0 flex-1 truncate px-2 text-title-large">{title}</h1>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  )
}
