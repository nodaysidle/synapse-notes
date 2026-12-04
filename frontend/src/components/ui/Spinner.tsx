interface SpinnerProps {
  label?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: 'w-4 h-4 border-2',
  md: 'w-8 h-8 border-2',
  lg: 'w-12 h-12 border-2',
}

export function Spinner({ label = 'Loading', size = 'md', className = '' }: SpinnerProps) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <div className={`${sizes[size]} animate-spin rounded-full border-md3-primary border-t-transparent motion-reduce:animate-[spin_2s_linear_infinite]`} />
      <span className="sr-only">{label}</span>
    </div>
  )
}
