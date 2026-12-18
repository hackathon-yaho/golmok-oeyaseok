import { useState } from 'react'
import { useDemo, useMyTicket, useReservations, useReserve, useShopBoard } from '../api/queries'
import type { GameRef, ReservableShop, ShopBoard, Side } from '../api/types'
import { FanBar, StationCrowd } from '../components/FanBar'
import { TeamLogo } from '../components/Matchup'
import { Notice, Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { ShopBrowser } from '../components/ShopBrowser'
import { TicketCard } from '../components/TicketCard'
import { TicketDialog } from '../components/TicketDialog'
import { Button, Choice, ErrorText } from '../components/ui'
import { readTeam, saveTeam } from '../lib/fan'
import { formatDate, formatDateTime, formatNumber } from '../lib/format'
import { isStarted, openCount, registeredShops, seatOptions } from '../lib/seats'
import { useSelectedId } from '../lib/selected'
import { arriveIfReserved } from '../lib/ticket'

/** 예약 탭. 고른 경기가 시작하기 전에는 자리를, 시작한 뒤에는 어느 팀 팬이 어디 있는지 본다. */
export function FanPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(useSelectedId())
  if (!demo || !board.data) return <Pending {...board} />

  const { game } = board.data
  if (game.id === demo.replay_game.id && demo.scene === 'next_day') {
    return (
      <div className="mt-2">
        <PenaltyNotice />
        <Notice>이 경기는 끝났어요.</Notice>
      </div>
    )
  }
  return <TicketOffice key={game.id} board={board.data} now={demo.now} />
}

function TicketOffice({ board, now }: { board: ShopBoard; now: string }) {
  const { data: mine } = useReservations()
  const ticket = useMyTicket()
  const [isDone, setIsDone] = useState(false)
  const { game, is_accepting, is_reserved } = board
  const isPlaying = isStarted(game, now)
  const shops = registeredShops(board.shops)
  const suspended = mine?.penalty.suspended_until
  /** 예약할 수 없으면 그 까닭. 그래도 가게는 볼 수 있다. */
  const blocked = isPlaying
    ? '경기가 시작해 예약이 끝났어요'
    : suspended
      ? `${formatDate(suspended)}까지 예약할 수 없어요`
      : is_reserved
        ? '아직 입장하지 않은 예약이 있어요'
        : is_accepting
          ? undefined
          : '지금은 예약을 받지 않아요'

  return (
    <ShopBrowser
      game={game}
      shops={shops}
      teams={isPlaying ? game : undefined}
      aside={
        isPlaying
          ? '예약 끝'
          : shops.length > 0 && `${shops.filter((shop) => openCount(shop) > 0).length}곳 남음`
      }
      empty="이 경기는 아직 골목 자리를 열지 않았어요"
      badge={(shop) =>
        isPlaying ? (
          <span className="shrink-0 text-[0.9375rem] font-semibold whitespace-nowrap">{fansIn(shop, game)}</span>
        ) : (
          <SeatBadge open={openCount(shop)} />
        )
      }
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
              arriveBy={board.arrive_by ?? arriveIfReserved(game, now)}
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
      {!isPlaying && !is_accepting && shops.length > 0 && (
        <p className="mt-3 px-1 font-semibold">지금은 예약을 받지 않아요</p>
      )}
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
      className={`shrink-0 rounded-full px-3 py-1.5 text-[0.9375rem] font-semibold whitespace-nowrap ${open > 0 ? 'bg-accent-soft text-accent-deep' : 'bg-ink/75 text-white'}`}
    >
      {open > 0 ? `${open}자리` : '매진'}
    </span>
  )
}

interface ReserveFormProps {
  board: ShopBoard
  shop: ReservableShop
  arriveBy: string
  onDone: () => void
}

/** 자리를 고르고 티켓을 받는다. 이름도 돈도 묻지 않는다. */
function ReserveForm({ board, shop, arriveBy, onDone }: ReserveFormProps) {
  const reserve = useReserve()
  const options = seatOptions(shop)
  const [size, setSize] = useState(options.find(({ open }) => open > 0)?.size ?? options[0]?.size)
  const isFull = !options.some((option) => option.size === size && option.open > 0)
  const { game } = board
  // 고른 적이 없으면 그 가게가 응원하는 팀에서 시작한다.
  const [cheering, setCheering] = useState<Side>(() =>
    readTeam() === game.home ? 'home' : readTeam() === game.away ? 'away' : shop.side,
  )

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
      <Choice
        legend="어느 팀을 응원하세요?"
        name="cheering"
        options={(['home', 'away'] as const).map((value) => ({
          value,
          label: (
            <span className="flex items-center gap-2">
              <TeamLogo team={game[value]} className="size-8" />
              {game[value]}
            </span>
          ),
        }))}
        value={cheering}
        onChange={setCheering}
        className="mt-5"
      />
      <div className="mt-5 rounded-xl bg-accent-soft px-4 py-3 text-center">
        <p className="text-lg font-bold text-accent-deep">{formatDateTime(arriveBy)}까지 와 주세요</p>
        <p className="mt-0.5 text-[0.9375rem] text-soft">늦으면 가게에서 노쇼로 처리할 수 있어요.</p>
      </div>
      <p className="mt-3 text-center text-[0.9375rem] text-soft">1번이어도 먼저 온 팀이 좋은 자리를 골라요.</p>
      <ErrorText error={reserve.error} />
      <Button
        disabled={reserve.isPending || isFull}
        onClick={() =>
          // 예약되면 목록이 바뀌어 이 창이 먼저 사라진다. mutate에 거는 onSuccess는 그때 불리지 않는다.
          reserve
            .mutateAsync({ game_id: game.id, shop_id: shop.id, party_size: size, seat_size: size, cheering })
            .then(
              () => {
                saveTeam(game[cheering])
                onDone()
              },
              () => undefined,
            )
        }
        className="mt-4 w-full"
      >
        {isFull ? '매진' : '예약하기'}
      </Button>
    </div>
  )
}
