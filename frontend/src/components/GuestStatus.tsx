import type { ReservationStatus } from '../api/types'
import { GUEST_STATUS } from '../lib/guest'

/** 아직 할 일이 남은 손님만 속이 빈 동그라미다. */
const LOOKS: Record<ReservationStatus, string> = {
  reserved: 'border-2 border-over bg-white',
  seated: 'bg-tone',
  paid: 'bg-accent',
  canceled: 'bg-faint',
  no_show: 'bg-alert',
}

/** 손님이 지금 어떤 상태인지. 색만으로 알리지 않고 늘 말을 함께 쓴다. */
export function GuestStatus({ status }: { status: ReservationStatus }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[0.9375rem] font-semibold whitespace-nowrap">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${LOOKS[status]}`} />
      <span>{GUEST_STATUS[status]}</span>
    </span>
  )
}
