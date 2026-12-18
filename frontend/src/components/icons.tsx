import type { ReactNode } from 'react'

function icon(children: ReactNode) {
  return function Icon({ className = 'size-6' }: { className?: string }) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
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

export const TicketIcon = icon(
  <>
    <path d="M3.5 7h17v3.5a1.8 1.8 0 0 0 0 3.5v3h-17v-3a1.8 1.8 0 0 0 0-3.5z" />
    <path d="M14.5 7v2M14.5 11.2v1.8M14.5 15.2v2" />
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

export const ArrowIcon = icon(<path d="M5 12h14M13 6l6 6-6 6" />)
export const CheckIcon = icon(<path d="M5 12.5l4.5 4.5L19 7" />)
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />)
export const PinIcon = icon(
  <>
    <path d="M12 21c4.5-5 7-8.3 7-11.5a7 7 0 1 0-14 0C5 12.7 7.5 16 12 21z" />
    <circle cx="12" cy="9.5" r="2.3" />
  </>,
)
export const CameraIcon = icon(
  <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8h3v3H8zM13 8h3v3h-3zM8 13h3v3H8zM13 13h1.5M16 16v-1.5" />,
)
export const HomeIcon = icon(<path d="M4 11l8-7 8 7v8.5a.5.5 0 0 1-.5.5H15v-6H9v6H4.5a.5.5 0 0 1-.5-.5z" />)
export const StoreIcon = icon(
  <>
    <path d="M4.5 4h15L21 9.500H3z" />
    <path d="M5 9.500V20h14V9.500M9.5 20v-5.500h5V20" />
  </>,
)
export const ClockIcon = icon(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7v5.300l3.5 2" />
  </>,
)
export const BackIcon = icon(<path d="M15 5l-7 7 7 7" />)
export const ChevronIcon = icon(<path d="M9 5l7 7-7 7" />)
