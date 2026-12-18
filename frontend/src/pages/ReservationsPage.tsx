import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useCancelReservation, useReservations } from '../api/queries'
import type { Reservation, ReservationStatus } from '../api/types'
import { Dialog } from '../components/Dialog'
import { Matchup, TeamLogos } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { Button, Empty, ErrorText, Stat, Tag } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatDateTime, teamOf } from '../lib/format'

const STATUS: Record<ReservationStatus, string> = {
  reserved: '예약됨',
  seated: '입장함',
  paid: '결제함',
  canceled: '취소함',
  no_show: '오지 않음',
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
        <p role="status" className="mb-5 rounded-xl bg-ink px-4 py-3 font-semibold text-white">
          예약했어요
        </p>
      )}
      {reservations.length === 0 ? (
        <Empty title="아직 예약이 없어요">
          <p>매진된 경기를 골라 자리를 잡아 보세요</p>
          <Link to="/fan" className={buttonClass('primary', 'mt-6 w-full')}>
            자리 예약하기
          </Link>
        </Empty>
      ) : (
        <ul>
          {reservations.toReversed().map((reservation) => (
            <li key={reservation.id} className="border-rule py-5 first:pt-1 not-first:border-t">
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

/** 입장권. 가게에 보여 줄 QR과 코드를 맨 위에 크게 둔다. */
function Ticket({ reservation, onCancel }: { reservation: Reservation; onCancel: () => void }) {
  const { game, shop } = reservation
  return (
    <article>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl leading-snug font-bold">{shop.name}</h2>
        <Tag isStrong>{STATUS.reserved}</Tag>
      </div>
      <p className="mt-0.5 text-soft">가게에 들어갈 때 이 QR을 보여 주세요</p>
      <div className="my-5 flex items-center gap-5">
        <QRCodeSVG
          value={reservation.qr_value}
          size={168}
          fgColor="#1a1a1a"
          title="입장 QR"
          className="shrink-0"
        />
        <div className="min-w-0">
          <p className="text-lg leading-snug font-bold">
            {reservation.nickname} {reservation.party_size}명
          </p>
          <p className="mt-2 text-sm text-muted">예약 코드</p>
          <p className="text-xl font-bold tracking-[0.08em]">{reservation.code}</p>
        </div>
      </div>
      <dl>
        <Stat label="경기">
          <Matchup game={game} />
        </Stat>
        <Stat label="시작">{formatDateTime(game.start_at)}</Stat>
        <Stat label="위치">{shop.address}</Stat>
        <Stat label="구역">{teamOf(game, shop.side)}</Stat>
        <Stat label="자리">{reservation.seat_size}인석</Stat>
      </dl>
      {reservation.can_cancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-3 min-h-11 w-full text-[0.9375rem] font-medium text-soft underline decoration-faint underline-offset-4 hover:text-ink"
        >
          예약 취소
        </button>
      )}
    </article>
  )
}

/** 입장했거나 취소한 예약. QR을 더 쓰지 않으므로 줄여서 보인다. */
function PastReservation({ reservation }: { reservation: Reservation }) {
  const { game, shop, status } = reservation
  return (
    <article className="flex items-center gap-3">
      <TeamLogos game={game} />
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{shop.name}</h2>
        <p className="text-[0.9375rem] text-muted">
          <Matchup game={game} />, {formatDateTime(game.start_at)}
        </p>
        <p className="text-[0.9375rem] text-muted">
          {reservation.party_size}명, {reservation.seat_size}인석, {reservation.code}
        </p>
      </div>
      <Tag>{STATUS[status]}</Tag>
    </article>
  )
}

function CancelDialog({ reservation, onClose }: { reservation: Reservation; onClose: () => void }) {
  const cancel = useCancelReservation()
  return (
    <Dialog title="예약을 취소할까요?" onClose={onClose}>
      <p className="text-[0.9375rem] text-soft">
        {reservation.shop.name}의 {reservation.party_size}명 자리를 다른 손님이 예약할 수 있게 돼요.
      </p>
      <ErrorText error={cancel.error} />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button tone="sub" onClick={onClose}>
          그대로 두기
        </Button>
        <Button
          disabled={cancel.isPending}
          onClick={() => cancel.mutate(reservation.id, { onSuccess: onClose })}
        >
          예약 취소
        </Button>
      </div>
    </Dialog>
  )
}
