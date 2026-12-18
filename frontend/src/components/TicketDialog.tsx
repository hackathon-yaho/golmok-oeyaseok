import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { useCancelReservation, useDemo } from '../api/queries'
import type { Reservation } from '../api/types'
import { formatDateTime, formatTime } from '../lib/format'
import { arriveBy, isLate } from '../lib/ticket'
import { Dialog } from './Dialog'
import { Matchup, TeamLogo } from './Matchup'
import { Button, ErrorText } from './ui'

interface Props {
  ticket: Reservation
  /** 방금 예약했을 때 아래에 잠깐 띄울 말 */
  toast?: string
  onClose: () => void
}

/** 티켓 한 장. 위는 경기와 내 자리, 뜯는 선 아래는 가게에 보여 줄 QR이다. */
export function TicketDialog({ ticket, toast, onClose }: Props) {
  const cancel = useCancelReservation()
  const { data: demo } = useDemo()
  const [isCanceling, setIsCanceling] = useState(false)
  const { game, shop, number, seat_size, code } = ticket
  const isSeated = ticket.status !== 'reserved'

  return (
    <Dialog isCentered title="내 티켓" onClose={onClose}>
      <div className="mt-1 rounded-2xl bg-accent text-center text-white">
        <div className="flex items-center justify-center gap-2.5 px-5 pt-5">
          <TeamLogo team={game.home} className="size-9" />
          <span className="text-[0.9375rem] leading-snug">
            <Matchup game={game} className="block font-semibold" />
            <span className="block text-white/85">{formatDateTime(game.start_at)}</span>
          </span>
          <TeamLogo team={game.away} className="size-9" />
        </div>
        <p className="mt-4 text-sm text-white/85">예약번호</p>
        <p className="text-6xl leading-tight font-bold tracking-tight">{number}번</p>
        <p className="mt-1 pb-5 text-lg font-semibold">
          {shop.name}, {seat_size}인석
        </p>
        <div aria-hidden="true" className="relative mx-5 border-t-2 border-dashed border-white/40">
          <span className="absolute -top-2.75 -left-7.5 size-5 rounded-full bg-white" />
          <span className="absolute -top-2.75 -right-7.5 size-5 rounded-full bg-white" />
        </div>
        {isSeated ? (
          <p className="py-6 text-lg font-bold">입장했어요</p>
        ) : (
          <div className="py-5">
            <span className="inline-block rounded-xl bg-white p-2.5">
              <QRCodeSVG value={ticket.qr_value} size={112} fgColor="#1a1a1a" title="입장 QR" />
            </span>
            <p className="mt-1.5 text-[0.9375rem]">
              가게에 보여 주세요 <strong>{code}</strong>
            </p>
          </div>
        )}
      </div>
      {!isSeated && (
        <p className="mt-4 text-center text-[0.9375rem] text-soft">
          {demo && isLate(ticket, demo.now) ? (
            '입장 시간이 지났어요'
          ) : (
            <>
              <strong className="text-ink">{formatTime(arriveBy(ticket))}까지</strong> 안 오면 취소돼요
            </>
          )}
        </p>
      )}

      {ticket.can_cancel &&
        (isCanceling ? (
          <>
            <ErrorText error={cancel.error} />
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button tone="sub" onClick={() => setIsCanceling(false)}>
                그대로 두기
              </Button>
              <Button
                disabled={cancel.isPending}
                // 취소되면 티켓과 함께 이 창이 먼저 사라진다.
                onClick={() => cancel.mutateAsync(ticket.id).then(onClose, () => undefined)}
                className="min-h-12!"
              >
                취소하기
              </Button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setIsCanceling(true)}
            className="mt-1 min-h-11 w-full text-[0.9375rem] text-muted underline underline-offset-4 hover:text-ink"
          >
            예약 취소
          </button>
        ))}

      {toast && (
        <p
          role="status"
          className="pointer-events-none fixed inset-x-0 bottom-8 mx-auto w-fit animate-toast rounded-full bg-ink px-5 py-3 text-[0.9375rem] font-semibold text-white"
        >
          {toast}
        </p>
      )}
    </Dialog>
  )
}
