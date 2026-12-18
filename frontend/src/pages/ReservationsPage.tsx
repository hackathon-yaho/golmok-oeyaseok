import { QRCodeSVG } from 'qrcode.react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { useCancelReservation, useReservations } from '../api/queries'
import type { Reservation, ReservationStatus } from '../api/types'
import { Dialog } from '../components/Dialog'
import { PinIcon, TicketIcon } from '../components/icons'
import { Matchup } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { Button, ErrorText, Panel, Tag } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatDateTime, teamOf } from '../lib/format'

const STATUS: Record<ReservationStatus, { label: string; tone: 'good' | 'plain' | 'line' }> = {
  reserved: { label: '예약됨', tone: 'line' },
  seated: { label: '입장함', tone: 'good' },
  paid: { label: '결제함', tone: 'good' },
  canceled: { label: '취소함', tone: 'plain' },
  no_show: { label: '오지 않음', tone: 'plain' },
}

/** S-05 내 예약 */
export function ReservationsPage() {
  const mine = useReservations()
  const [cancelingId, setCancelingId] = useState<string>()
  const { state } = useLocation() as { state: { isNew?: boolean } | null }
  if (!mine.data) return <Pending {...mine} />

  const { reservations } = mine.data
  const canceling = reservations.find(({ id }) => id === cancelingId)

  return (
    <>
      <PenaltyNotice />
      {state?.isNew && reservations.at(-1)?.status === 'reserved' && (
        <p role="status" className="mb-3 font-semibold text-grass-dark">
          예약했습니다.
        </p>
      )}
      {reservations.length === 0 ? (
        <Panel className="px-5 py-9 md:py-12 text-center">
          <TicketIcon className="mx-auto mb-3 size-10 text-muted/60" />
          <p className="text-muted">아직 예약이 없습니다.</p>
          <Link to="/fan" className={buttonClass('primary', 'mt-4')}>
            자리 예약하기
          </Link>
        </Panel>
      ) : (
        <ul className="grid gap-5">
          {reservations.toReversed().map((reservation) => (
            <li key={reservation.id}>
              {reservation.status === 'reserved' ? (
                <Ticket reservation={reservation} onCancel={() => setCancelingId(reservation.id)} />
              ) : (
                <PastReservation reservation={reservation} />
              )}
            </li>
          ))}
        </ul>
      )}
      {canceling && (
        <CancelDialog reservation={canceling} onClose={() => setCancelingId(undefined)} />
      )}
    </>
  )
}

/** 입장권. 아래쪽 조각에 QR과 예약 코드가 있다. */
function Ticket({ reservation, onCancel }: { reservation: Reservation; onCancel: () => void }) {
  const { game, shop } = reservation
  return (
    <article className="overflow-hidden rounded-2xl border border-fence">
      <div className="bg-fence p-4 md:p-5 text-white">
        <div className="flex items-start justify-between gap-3 text-white/85">
          <div>
            <p>{formatDateTime(game.start_at)}</p>
            <Matchup game={game} />
          </div>
          <Tag tone={STATUS.reserved.tone}>{STATUS.reserved.label}</Tag>
        </div>
        <h2 className="mt-2 font-sign text-3xl leading-tight">{shop.name}</h2>
        <p className="mt-1 flex items-center gap-1 text-white/85">
          <PinIcon className="size-4 shrink-0" />
          {shop.address}
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-x-4">
          <Fact label="구역">{teamOf(game, shop.side)}</Fact>
          <Fact label="일행">{reservation.party_size}명</Fact>
          <Fact label="좌석">{reservation.seat_size}인석</Fact>
        </dl>
      </div>
      <div className="flex flex-col items-center border-t-3 border-dashed border-line bg-white p-4 md:p-5 text-center">
        <p className="mb-1 font-semibold">가게에서 이 QR을 보여 주세요</p>
        <QRCodeSVG value={reservation.qr_value} size={164} marginSize={2} title="입장 QR" />
        <p className="mt-1 text-sm text-muted">예약 코드</p>
        <p className="font-sign text-3xl tracking-wide">{reservation.code}</p>
        <p className="mt-1 text-sm text-muted">{reservation.nickname} 님</p>
        {reservation.can_cancel && (
          <Button tone="outline" onClick={onCancel} className="mt-3 w-full">
            예약 취소
          </Button>
        )}
      </div>
    </article>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-white/75">{label}</dt>
      <dd className="text-lg font-bold">{children}</dd>
    </div>
  )
}

/** 입장했거나 취소한 예약. QR을 더 쓰지 않으므로 줄여서 보인다. */
function PastReservation({ reservation }: { reservation: Reservation }) {
  const { game, shop, status } = reservation
  return (
    <Panel className="p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold">{shop.name}</h2>
        <Tag tone={STATUS[status].tone}>{STATUS[status].label}</Tag>
      </div>
      <p className="mt-1 text-muted">
        {formatDateTime(game.start_at)} <Matchup game={game} />
      </p>
      <p className="mt-1 text-muted">
        {reservation.party_size}명, {reservation.seat_size}인석, 예약 코드 {reservation.code}
      </p>
    </Panel>
  )
}

function CancelDialog({ reservation, onClose }: { reservation: Reservation; onClose: () => void }) {
  const cancel = useCancelReservation()
  return (
    <Dialog title="예약을 취소할까요?" onClose={onClose}>
      <p className="text-muted">
        {reservation.shop.name}의 {reservation.party_size}명 자리를 비웁니다.
      </p>
      <ErrorText error={cancel.error} />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button tone="outline" onClick={onClose}>
          그대로 두기
        </Button>
        <Button
          tone="danger"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate(reservation.id, { onSuccess: onClose })}
        >
          예약 취소
        </Button>
      </div>
    </Dialog>
  )
}
