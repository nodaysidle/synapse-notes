import { ButtonHTMLAttributes, forwardRef } from 'react'

interface FabProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'surface'
  size?: 'sm' | 'md' | 'lg'
  label?: string
}

const variants = {
  primary: 'bg-md3-primary-container text-md3-on-primary-container hover:bg-md3-secondary-container',
  secondary: 'bg-md3-secondary-container text-md3-on-secondary-container hover:bg-md3-surface-container-highest',
  surface: 'bg-md3-surface-container-high text-md3-primary hover:bg-md3-surface-container-highest',
}

const sizes = {
  sm: 'h-10 w-10 rounded-md3-lg',
  md: 'h-14 w-14 rounded-md3-lg',
  lg: 'h-24 w-24 rounded-md3-2xl',
}

const extendedSizes = {
  sm: 'h-10 px-4 gap-2 rounded-md3-lg',
  md: 'h-14 px-5 gap-3 rounded-md3-lg',
  lg: 'h-24 px-6 gap-3 rounded-md3-2xl',
}

export const FAB = forwardRef<HTMLButtonElement, FabProps>(
  ({ className = '', variant = 'primary', size = 'md', label, children, ...props }, ref) => {
    const shape = label ? extendedSizes[size] : sizes[size]

    return (
      <button
        ref={ref}
        aria-label={label}
        className={`${variants[variant]} ${shape} inline-flex items-center justify-center shadow-elevation-3 transition-all duration-200 hover:shadow-elevation-4 active:shadow-elevation-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${className}`}
        {...props}
      >
        {children}
        {label && <span className="text-label-large">{label}</span>}
      </button>
    )
  }
)

FAB.displayName = 'FAB'
