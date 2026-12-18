import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { useCancelReservation, useDemo, useReservations } from '../api/queries'
import type { Reservation } from '../api/types'
import { formatDate, formatDateTime, formatTime, formatUntil } from '../lib/format'
import { qrUrl } from '../lib/qr'
import { isLate } from '../lib/ticket'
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
  const { game, shop, number, party_size, seat_size, code } = ticket
  const isSeated = ticket.status !== 'reserved'
  useReservations({ isWatching: !isSeated })
  const until = ticket.arrive_by
  const cheering = ticket.cheering && game[ticket.cheering]

  return (
    <Dialog isCentered title="내 티켓" onClose={onClose}>
      <div className="mt-1 rounded-2xl bg-accent text-center text-white">
        <div className="flex items-center justify-center gap-2.5 px-5 pt-4">
          <TeamLogo team={game.home} className="size-9" />
          <span className="text-[0.9375rem] leading-snug">
            <Matchup game={game} className="block font-semibold" />
            <span className="block text-white/85">{formatDateTime(game.start_at)} 시작</span>
          </span>
          <TeamLogo team={game.away} className="size-9" />
        </div>
        {/* 언제까지 가야 하는지를 번호만큼 크게 보인다. */}
        <div className="mx-5 mt-3 grid grid-cols-[1.35fr_1fr] divide-x divide-white/25">
          <div>
            <p className="text-sm text-white/85">{formatDate(until)}</p>
            <p className="text-5xl leading-tight font-bold tracking-tight">{formatTime(until)}</p>
            <p className="text-sm font-semibold">까지 입장</p>
          </div>
          <div>
            <p className="text-sm text-white/85">예약번호</p>
            <p className="text-5xl leading-tight font-bold tracking-tight">{number}번</p>
            <p className="text-sm font-semibold">
              {party_size}명, {seat_size}인석
            </p>
          </div>
        </div>
        {!isSeated && demo && (
          <p className="mx-auto mt-3 w-fit rounded-full bg-black/20 px-3.5 py-1 text-[0.9375rem] font-semibold">
            {isLate(ticket, demo.now) ? '입장 시간이 지났어요' : `${formatUntil(until, demo.now)} 남았어요`}
          </p>
        )}
        <p className="mt-3 flex items-center justify-center gap-2 pb-4 text-lg font-semibold">
          {shop.name}
          {cheering && (
            <span className="flex items-center gap-1 text-[0.9375rem]">
              <TeamLogo team={cheering} className="size-6" />
              {cheering} 응원
            </span>
          )}
        </p>
        <div aria-hidden="true" className="relative mx-5 border-t-2 border-dashed border-white/40">
          <span className="absolute -top-2.75 -left-7.5 size-5 rounded-full bg-white" />
          <span className="absolute -top-2.75 -right-7.5 size-5 rounded-full bg-white" />
        </div>
        {isSeated ? (
          <p className="py-6 text-lg font-bold">입장했어요</p>
        ) : (
          <div className="py-4">
            <a
              href={qrUrl({ shopId: shop.id, value: ticket.qr_value })}
              className="inline-block rounded-xl bg-white p-4"
            >
              <QRCodeSVG
                value={qrUrl({ shopId: shop.id, value: ticket.qr_value })}
                // 웹캠으로도 읽히게 크게 둔다.
                size={208}
                fgColor="#1a1a1a"
                title="입장 QR"
              />
            </a>
            <p className="mt-1.5 text-[0.9375rem]">
              가게에 보여 주세요 <strong>{code}</strong>
            </p>
          </div>
        )}
      </div>
      {!isSeated && (
        <p className="mt-3 text-center text-[0.9375rem] text-soft">1번이어도 먼저 온 팀이 좋은 자리를 골라요.</p>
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
