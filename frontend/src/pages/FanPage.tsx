import { useState } from 'react'
import { useDemo, useMyTicket, useReservations, useReserve, useShopBoard } from '../api/queries'
import type { GameRef, ReservableShop, ShopBoard } from '../api/types'
import { FanBar, StationCrowd } from '../components/FanBar'
import { TeamLogo } from '../components/Matchup'
import { Notice, Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { ShopBrowser } from '../components/ShopBrowser'
import { TicketCard } from '../components/TicketCard'
import { TicketDialog } from '../components/TicketDialog'
import { Button, Choice, ErrorText } from '../components/ui'
import { formatDate, formatDateTime, formatNumber } from '../lib/format'
import { isStarted, openCount, registeredShops, seatOptions } from '../lib/seats'

/** 예약 탭. 경기가 끝날 때까지 예약을 받고, 시작한 뒤에는 어느 팀 팬이 어디 있는지도 보인다. */
export function FanPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  if (!demo || !board.data) return <Pending {...board} />
  if (demo.scene === 'next_day') {
    return (
      <div className="mt-2">
        <PenaltyNotice />
        <Notice>이 경기는 끝났어요.</Notice>
      </div>
    )
  }
  return <TicketOffice board={board.data} isPlaying={isStarted(board.data.game, demo.now)} />
}

function TicketOffice({ board, isPlaying }: { board: ShopBoard; isPlaying: boolean }) {
  const { data: mine } = useReservations()
  const ticket = useMyTicket()
  const [isDone, setIsDone] = useState(false)
  const { game, is_accepting, is_paused, is_reserved } = board
  const shops = registeredShops(board.shops)
  const suspended = mine?.penalty.suspended_until
  const closed = is_paused
    ? '역이 붐벼 잠시 예약을 받지 않아요'
    : is_accepting
      ? undefined
      : '지금은 예약을 받지 않아요'
  /** 예약할 수 없으면 그 까닭. 그래도 가게는 볼 수 있다. */
  const blocked = suspended
    ? `${formatDate(suspended)}까지 예약할 수 없어요`
    : is_reserved
      ? '아직 입장하지 않은 예약이 있어요'
      : closed

  return (
    <ShopBrowser
      game={game}
      shops={shops}
      teams={isPlaying ? game : undefined}
      aside={isPlaying ? '경기 중' : <time dateTime={game.start_at}>{formatDateTime(game.start_at)}</time>}
      badge={(shop) => (
        <span className="grid shrink-0 justify-items-end gap-1">
          <SeatBadge open={openCount(shop)} />
          {isPlaying && <span className="text-sm text-muted">{fansIn(shop, game)}</span>}
        </span>
      )}
      detail={(shop, close) => (
        <>
          {isPlaying && (
            <p className="mt-3 flex items-center justify-center gap-2.5 rounded-xl bg-chalk px-4 py-2.5 font-semibold">
              <TeamLogo team={game[shop.side]} className="size-8" />
              {fansIn(shop, game)}이 보고 있어요
            </p>
          )}
          {blocked ? (
            <p className="mt-4 rounded-xl bg-chalk px-4 py-3.5 text-center font-semibold">{blocked}</p>
          ) : (
            <ReserveForm
              board={board}
              shop={shop}
              onDone={() => {
                close()
                setIsDone(true)
              }}
            />
          )}
        </>
      )}
    >
      {ticket && (
        <div className="mt-3">
          <TicketCard ticket={ticket} />
        </div>
      )}
      <div className="mt-3 empty:hidden">
        <PenaltyNotice />
      </div>
      {closed && <p className="mt-3 px-1 font-semibold">{closed}</p>}
      {isPlaying && (
        <section className="card mt-3 p-5">
          <h2 className="mb-3 text-lg font-bold">지금 골목 응원</h2>
          <FanBar game={game} shops={shops} />
          <StationCrowd />
        </section>
      )}
      {isDone && ticket && (
        <TicketDialog ticket={ticket} toast="예약했어요" onClose={() => setIsDone(false)} />
      )}
    </ShopBrowser>
  )
}

/** 가게마다 응원하는 팀이 정해져 있어, 앉은 손님을 모두 그 팀의 팬으로 본다. */
function fansIn({ side, seated }: ReservableShop, game: GameRef): string {
  return `${game[side]} 팬 ${formatNumber(seated)}명`
}

function SeatBadge({ open }: { open: number }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-[0.9375rem] font-semibold whitespace-nowrap ${open > 0 ? 'bg-accent-soft text-accent-deep' : 'bg-chalk text-muted'}`}
    >
      {open > 0 ? `${open}자리` : '매진'}
    </span>
  )
}

interface ReserveFormProps {
  board: ShopBoard
  shop: ReservableShop
  onDone: () => void
}

/** 자리를 고르고 티켓을 받는다. 이름도 돈도 묻지 않는다. */
function ReserveForm({ board, shop, onDone }: ReserveFormProps) {
  const reserve = useReserve()
  const options = seatOptions(shop)
  const [size, setSize] = useState(options.find(({ open }) => open > 0)?.size ?? options[0]?.size)
  const isFull = !options.some((option) => option.size === size && option.open > 0)

  return (
    <div className="mt-5">
      <Choice
        legend="자리를 골라 주세요"
        name="seat-size"
        options={options.map(({ size: value, open }) => ({
          value,
          label: (
            <span className="py-2.5 text-center leading-snug">
              {value}인석
              <span className="block text-sm font-medium text-muted">
                {open > 0 ? `${open}개 남음` : '매진'}
              </span>
            </span>
          ),
        }))}
        value={size}
        onChange={setSize}
      />
      <ul className="mt-4 grid gap-1.5 text-[0.9375rem] text-soft">
        <li>1번이어도 먼저 온 팀이 좋은 자리를 골라요.</li>
        <li>경기가 끝날 때까지 입장하지 않으면 노쇼 1번이에요.</li>
      </ul>
      <ErrorText error={reserve.error} />
      <Button
        disabled={reserve.isPending || isFull}
        onClick={() =>
          // 예약되면 목록이 바뀌어 이 창이 먼저 사라진다. mutate에 거는 onSuccess는 그때 불리지 않는다.
          reserve
            .mutateAsync({ game_id: board.game.id, shop_id: shop.id, party_size: size })
            .then(onDone, () => undefined)
        }
        className="mt-5 w-full"
      >
        {isFull ? '매진' : '예약하기'}
      </Button>
    </div>
  )
}
