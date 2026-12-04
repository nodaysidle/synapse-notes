import { HTMLAttributes, ReactNode } from 'react'

interface NavigationBarItem {
  id: string
  label: string
  icon: ReactNode
}

interface NavigationBarProps extends HTMLAttributes<HTMLElement> {
  items: NavigationBarItem[]
  selectedId: string
  onItemSelected?: (id: string) => void
}

export function NavigationBar({ items, selectedId, onItemSelected, className = '', ...props }: NavigationBarProps) {
  return (
    <nav aria-label="Primary" className={`w-full bg-md3-surface ${className}`} {...props}>
      <ul className="flex w-full items-stretch justify-around">
        {items.map((item) => {
          const selected = item.id === selectedId
          return (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                aria-current={selected ? 'page' : undefined}
                onClick={() => onItemSelected?.(item.id)}
                className="flex w-full flex-col items-center gap-1 rounded-md3-md py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <span
                  className={`flex h-8 w-16 items-center justify-center rounded-full transition-colors ${
                    selected
                      ? 'bg-md3-secondary-container text-md3-on-secondary-container'
                      : 'text-md3-on-surface-variant'
                  }`}
                >
                  {item.icon}
                </span>
                <span
                  className={`leading-4 ${
                    selected
                      ? 'text-[0.75rem] font-semibold text-md3-on-surface'
                      : 'text-[0.75rem] font-medium text-md3-on-surface-variant'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
