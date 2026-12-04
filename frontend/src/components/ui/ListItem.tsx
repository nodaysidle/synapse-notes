import { HTMLAttributes, ReactNode, forwardRef } from 'react'

interface ListItemProps extends HTMLAttributes<HTMLLIElement> {
  headline: string
  supportingText?: string
  overline?: string
  leading?: ReactNode
  trailing?: ReactNode
  variant?: 'default' | 'interactive'
  size?: 'one-line' | 'two-line' | 'three-line'
}

const heights = {
  'one-line': 'min-h-14',
  'two-line': 'min-h-[72px]',
  'three-line': 'min-h-[88px]',
}

export const ListItem = forwardRef<HTMLLIElement, ListItemProps>(
  (
    {
      className = '',
      headline,
      supportingText,
      overline,
      leading,
      trailing,
      variant = 'default',
      size = 'two-line',
      ...props
    },
    ref
  ) => {
    const base = `flex w-full items-center gap-4 px-4 py-2 text-md3-on-surface ${heights[size]}`

    const content = (
      <>
        {leading && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center text-md3-on-surface-variant">
            {leading}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
          {overline && <span className="text-label-small text-md3-on-surface-variant">{overline}</span>}
          <span className="truncate text-body-large">{headline}</span>
          {supportingText && (
            <span className="text-body-medium text-md3-on-surface-variant">{supportingText}</span>
          )}
        </span>
        {trailing && <span className="flex shrink-0 items-center">{trailing}</span>}
      </>
    )

    return (
      <li ref={ref} className={`list-none ${className}`} {...props}>
        {variant === 'interactive' ? (
          <button
            type="button"
            className={`${base} rounded-md3-md text-left transition-colors hover:bg-md3-on-surface/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50`}
          >
            {content}
          </button>
        ) : (
          <div className={base}>{content}</div>
        )}
      </li>
    )
  }
)

ListItem.displayName = 'ListItem'
