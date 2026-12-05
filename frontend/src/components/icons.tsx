import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function outline(children: ReactNode) {
  return function Icon({ className = 'h-6 w-6', ...props }: IconProps) {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        {children}
      </svg>
    )
  }
}

/**
 * The N on the record button: three strokes with round ends, the same bars the
 * app icon is built from.
 */
export function NMark({ className = 'h-9 w-9', ...props }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M6.5 18.5v-13l11 13v-13" />
    </svg>
  )
}

export const StopIcon = outline(<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" />)
export const TimelineIcon = outline(
  <>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" />
  </>,
)
/** A speech bubble with a question in it: you ask, your notes answer. */
export const AskIcon = outline(
  <>
    <path d="M4 5.5h16v11h-8.5L7 20.5v-4H4z" />
    <path d="M10 9.3a2.1 2.1 0 1 1 3 1.9c-.6.3-1 .7-1 1.3" />
    <circle cx="12" cy="14.4" r="0.6" fill="currentColor" />
  </>,
)
export const ThreadsIcon = outline(
  <>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="18" cy="9" r="2.5" />
    <circle cx="9" cy="18" r="2.5" />
    <path d="M8.3 7l7.3 1.4M16.4 11l-5.7 5.2M6.7 8.4l1.6 7.2" />
  </>,
)
export const BackIcon = outline(<path d="M19 12H5m0 0l6-6m-6 6l6 6" />)
export const MoreIcon = outline(
  <>
    <circle cx="12" cy="5" r="1.25" fill="currentColor" />
    <circle cx="12" cy="12" r="1.25" fill="currentColor" />
    <circle cx="12" cy="19" r="1.25" fill="currentColor" />
  </>,
)
export const SearchIcon = outline(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </>,
)
export const CloseIcon = outline(<path d="M6 6l12 12M18 6L6 18" />)
export const EditIcon = outline(<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />)
export const ImageIcon = outline(
  <>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <path d="M4 16l4.5-4.5 4 4 2.5-2.5 5 5" />
    <circle cx="15.5" cy="9" r="1.25" fill="currentColor" />
  </>,
)
export const DownloadIcon = outline(<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" />)
export const TrashIcon = outline(<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6" />)
/** An open circle: something still to do. */
export const TodoIcon = outline(<circle cx="12" cy="12" r="7.5" />)
export const SendIcon = outline(<path d="M12 19V5m0 0l-6 6m6-6l6 6" />)
export const ChevronIcon = outline(<path d="M9 6l6 6-6 6" />)
export const MicIcon = outline(
  <>
    <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" />
  </>,
)
export const CheckIcon = outline(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const RefreshIcon = outline(
  <>
    <path d="M20 12a8 8 0 1 1-2.3-5.6L20 8.5" />
    <path d="M20 4v4.5h-4.5" />
  </>,
)
export const NotePlusIcon = outline(
  <>
    <path d="M14 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V11" />
    <path d="M17.5 3.5v6M14.5 6.5h6" />
  </>,
)
