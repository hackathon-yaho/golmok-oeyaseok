import { useState } from 'react'
import { useDemo, useMyTicket, useReservations, useShopBoard } from '../api/queries'
import type { GameRef, ReservableShop, ShopBoard } from '../api/types'
import { FanBar, StationCrowd } from '../components/FanBar'
import { Notice, Pending } from '../components/Notice'
import { PenaltyNotice } from '../components/PenaltyNotice'
import { PlanBar, PlanDialog } from '../components/PlanDialog'
import { ShopBrowser } from '../components/ShopBrowser'
import { ShopDialog } from '../components/ShopDialog'
import { TicketCard } from '../components/TicketCard'
import { TicketDialog } from '../components/TicketDialog'
import { formatDate, formatNumber } from '../lib/format'
import { isStarted, openCount, registeredShops } from '../lib/seats'
import { usePlan, useSelectedId } from '../lib/selected'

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
  const [planning, setPlanning] = useState<'first' | 'open' | 'closed'>('first')
  const { game, is_accepting, is_reserved } = board
  const plan = usePlan(game.id)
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

  // 처음 들어왔거나 경기가 바뀌었으면 인원과 응원팀부터 묻는다. 닫으면 다시 누를 때까지 묻지 않는다.
  const canPlan = !blocked && mine !== undefined && shops.length > 0
  const isAsking = canPlan && (planning === 'open' || (planning === 'first' && !plan))

  return (
    <>
      {canPlan && <PlanBar game={game} plan={plan} onEdit={() => setPlanning('open')} />}
      <ShopBrowser
        game={game}
        shops={shops}
        teams={isPlaying ? game : undefined}
        defaultSide={isPlaying ? undefined : plan?.side}
        party={plan?.party}
        aside={(list) =>
          isPlaying ? '예약 끝' : `${list.filter((shop) => openCount(shop, plan?.party) > 0).length}곳 예약 가능`
        }
        empty="이 경기는 아직 골목 자리를 열지 않았어요"
        badge={(shop) =>
          isPlaying ? (
            <span className="shrink-0 text-[0.9375rem] font-semibold whitespace-nowrap">{fansIn(shop, game)}</span>
          ) : (
            <SeatBadge open={openCount(shop, plan?.party)} />
          )
        }
        dialog={(shop, close) => (
          <ShopDialog
            board={board}
            shop={shop}
            plan={plan}
            blocked={blocked}
            isPlaying={isPlaying}
            onPlan={() => setPlanning('open')}
            onClose={close}
            onReserved={() => {
              close()
              setIsDone(true)
            }}
          />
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
      {isAsking && <PlanDialog board={board} onClose={() => setPlanning('closed')} />}
    </>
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
