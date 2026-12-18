import { Link, useParams } from 'react-router'
import { useDemo, useOwnerForecasts, useShopBoard, useShopReports, useToday } from '../api/queries'
import type { ReservationGuest } from '../api/types'
import { Audience } from '../components/Audience'
import { FloorPlan } from '../components/FloorPlan'
import { GameTitle } from '../components/GameTitle'
import { CameraIcon } from '../components/icons'
import { Pending } from '../components/Notice'
import { Panel, Tile, Tiles } from '../components/Panel'
import { Tag } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatDate, formatNumber, formatTime, formatWon } from '../lib/format'
import { GUEST_STATUS } from '../lib/guest'
import { fillOf, isStarted, openCount, seatsOf } from '../lib/seats'

/** 한눈에 보기에서 보이는 손님의 수 */
const SHOWN = 5

/** S-08 사장님의 첫 화면. 예매율, 자리 배치, 올 손님을 한 장에 모은다. */
export function OwnerHomePage() {
  const { shopId = '' } = useParams()
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: today } = useToday(shopId)
  const { data: forecasts } = useOwnerForecasts(shopId)
  const { data: reports } = useShopReports(shopId)
  const shop = board.data?.shops.find(({ id }) => id === shopId)
  if (!demo || !board.data || !shop) return <Pending {...board} />

  const { game } = board.data
  const { offered, reserved, rate } = fillOf([shop])
  const seats = seatsOf([shop])
  const open = openCount(shop)
  const hasStarted = isStarted(game, demo.now)
  const guests = today?.game?.id === game.id ? today.reservations : []
  const wanted = forecasts?.find(({ id }) => id === game.id)?.forecast.shop_recommended_seats
  const result = reports?.find((report) => report.game.id === game.id)?.numbers
  const base = `/owner/${shopId}`

  return (
    <>
      <GameTitle title="한눈에 보기" game={game} />
      <Tiles>
        <Tile isMain label="예매율" value={`${rate}%`} note={`${offered}자리 가운데 ${reserved}자리`} />
        <Tile
          label="예약"
          value={`${seats.reduce((sum, seat) => sum + seat.reserved, 0)}팀`}
          note={formatDate(game.start_at)}
        />
        <Tile
          label="남은 좌석"
          value={open > 0 ? `${open}개` : offered > 0 ? '매진' : '없음'}
          note={
            seats
              .filter((seat) => seat.count > seat.reserved)
              .map((seat) => `${seat.size}인석 ${seat.count - seat.reserved}개`)
              .join(', ') || (offered > 0 ? '모두 예약됐어요' : '아직 내놓지 않았어요')
          }
        />
        {result ? (
          <Tile label="음식값" value={formatWon(result.payment_amount)} note={`결제 ${result.payment_count}건`} />
        ) : hasStarted ? (
          <Tile label="앉은 손님" value={`${formatNumber(shop.seated)}명`} note={`${game[shop.side]} 응원 구역`} />
        ) : (
          <Tile
            label="알맞은 자리"
            value={wanted === undefined ? '아직' : `${formatNumber(wanted)}자리`}
            note="예상 관중에 맞춘 수"
          />
        )}
      </Tiles>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:mt-4 lg:grid-cols-[1.4fr_1fr] lg:gap-4">
        <Panel
          title="자리 배치"
          aside={
            !hasStarted && (
              <Link to={`${base}/seats`} className={buttonClass('small', 'text-ink')}>
                자리 고치기
              </Link>
            )
          }
        >
          <FloorPlan seats={seats} guests={guests} />
        </Panel>
        <Panel
          title={demo.scene === 'next_day' ? '다녀간 손님' : '손님 예정'}
          aside={
            guests.length > 0 && (
              <Link to={`${base}/today`} className={buttonClass('small', 'text-ink')}>
                손님 보기
              </Link>
            )
          }
        >
          {guests.length > 0 ? (
            <GuestList guests={guests} />
          ) : (
            <SeatList seats={seats} arriveBy={hasStarted ? undefined : game.start_at} />
          )}
        </Panel>
      </div>

      <Link
        to={`${base}/scan`}
        className={buttonClass('primary', 'fixed right-4 bottom-5 z-10 rounded-full! shadow-lg lg:hidden')}
      >
        <CameraIcon className="size-5" />
        QR 읽기
      </Link>

      <div className="mt-3 lg:mt-4">
        <Audience wantedOf={(id) => forecasts?.find((game) => game.id === id)?.forecast.shop_recommended_seats} />
      </div>
    </>
  )
}

/** 아직 오지 않은 손님을 먼저 보인다. */
function GuestList({ guests }: { guests: ReservationGuest[] }) {
  const list = guests.toSorted((a, b) => Number(b.status === 'reserved') - Number(a.status === 'reserved'))
  return (
    <ul>
      {list.slice(0, SHOWN).map(({ id, number, party_size, seat_size, arrive_by, status }) => (
        <li key={id} className="flex items-center gap-3 border-rule py-3 not-first:border-t first:pt-0">
          <span className="font-semibold">{number}번</span>
          <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-muted">
            {party_size}명, {seat_size}인석{status === 'reserved' && `, ${formatTime(arrive_by)}까지`}
          </span>
          <Tag isStrong={status === 'reserved'}>{GUEST_STATUS[status]}</Tag>
        </li>
      ))}
      {list.length > SHOWN && (
        <li className="border-t border-rule pt-3 text-[0.9375rem] text-muted">{list.length - SHOWN}팀 더 있어요</li>
      )}
    </ul>
  )
}

interface SeatListProps {
  seats: { size: number; reserved: number }[]
  /** 언제까지 오는지. 지난 경기면 없다 */
  arriveBy?: string
}

/** 손님 하나하나는 경기 날에만 나온다. 다른 날에는 좌석 종류마다 몇 팀인지 보인다. */
function SeatList({ seats, arriveBy }: SeatListProps) {
  const coming = seats.filter(({ reserved }) => reserved > 0)
  if (coming.length === 0) return <p className="py-8 text-center text-muted">예약한 손님이 없어요</p>
  return (
    <>
      <ul>
        {coming.map(({ size, reserved }) => (
          <li key={size} className="flex items-center justify-between border-rule py-3 not-first:border-t first:pt-0">
            <span className="font-semibold">{size}인석</span>
            <span className="text-lg font-bold">{reserved}팀</span>
          </li>
        ))}
      </ul>
      {arriveBy && (
        <p className="mt-3 rounded-xl bg-accent-soft px-4 py-3 text-center text-[0.9375rem] font-semibold text-accent-deep">
          {formatDate(arriveBy)} {formatTime(arriveBy)}까지 와요
        </p>
      )}
    </>
  )
}
