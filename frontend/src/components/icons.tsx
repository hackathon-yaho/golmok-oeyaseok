import type { ReactNode } from 'react'

function icon(children: ReactNode) {
  return function Icon({ className = 'size-6' }: { className?: string }) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        {children}
      </svg>
    )
  }
}

export const CalendarIcon = icon(
  <>
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </>,
)

export const SeatIcon = icon(
  <>
    <path d="M7 4v9h10V4" />
    <path d="M4 10v6h16v-6M7 16v4M17 16v4" />
  </>,
)

export const ForecastIcon = icon(
  <>
    <path d="M4 20V11M10 20V7M16 20v-6" />
    <path d="M3 4h18M20.5 20v-9" />
  </>,
)

export const GuestsIcon = icon(
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.4-4 3-6 6.5-6s6.1 2 6.5 6M15.5 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3.2 2.7 3.5 5.5" />
  </>,
)

export const ReportIcon = icon(
  <>
    <path d="M6 3.5h8.5L19 8v12.5H6z" />
    <path d="M9.5 16.5V14M12.5 16.5V11M15.5 16.5v-4" />
  </>,
)

export const FlowIcon = icon(
  <>
    <path d="M4 17l5-5.5 4 3.5 7-8.5" />
    <path d="M15.5 6.5H20V11" />
  </>,
)

export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />)
export const CameraIcon = icon(
  <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8h3v3H8zM13 8h3v3h-3zM8 13h3v3H8zM13 13h1.5M16 16v-1.5" />,
)
export const HomeIcon = icon(<path d="M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z" />)
export const LocateIcon = icon(
  <>
    <circle cx="12" cy="12" r="5" />
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
  </>,
)
export const BackIcon = icon(<path d="M15 5l-7 7 7 7" />)
export const DownIcon = icon(<path d="M6 9l6 6 6-6" />)
export const ChevronIcon = icon(<path d="M9 5l7 7-7 7" />)
export const ChatIcon = icon(
  <>
    <path d="M20 15.5a2 2 0 0 1-2 2H9.5L5 21v-3.5a2 2 0 0 1-1.5-2V6a2 2 0 0 1 2-2H18a2 2 0 0 1 2 2z" />
    <path d="M8 9h8M8 13h5" />
  </>,
)
export const CommentIcon = icon(
  <path d="M20 15.500a2 2 0 0 1-2 2H9.500L5 21v-3.500a2 2 0 0 1-1.5-2V6a2 2 0 0 1 2-2H18a2 2 0 0 1 2 2z" />,
)
export const HeartIcon = icon(
  <path d="M12 20S4 15 4 9.300A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.300C20 15 12 20 12 20z" />,
)
export const PencilIcon = icon(<path d="M4 20l1-4.500L16 4.5 19.5 8 8.5 19z" />)
export const SendIcon = icon(<path d="M12 19V5M6 11l6-6 6 6" />)
