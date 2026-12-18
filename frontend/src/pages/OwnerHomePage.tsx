import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useDemo, useOwnerForecasts, useShopBoard, useShopReports, useToday } from '../api/queries'
import type { ReportNumbers, ReservationGuest } from '../api/types'
import { Audience } from '../components/Audience'
import { ShareBar } from '../components/Charts'
import { FloorPlan } from '../components/FloorPlan'
import { GameTitle } from '../components/GameTitle'
import { GuestStatus } from '../components/GuestStatus'
import { CameraIcon } from '../components/icons'
import { LiveLine } from '../components/LiveNow'
import { Pending } from '../components/Notice'
import { Panel } from '../components/Panel'
import { OccupancyBar } from '../components/Report'
import { buttonClass } from '../lib/button'
import { formatNumber, formatTime, formatWon } from '../lib/format'
import { fillOf, isStarted, seatsOf } from '../lib/seats'

/** 한눈에 보기에서 보이는 손님의 수 */
const SHOWN = 6

/**
 * S-08 사장님의 첫 화면. 서울시 화면처럼 좌석 종류를 기록지로 견주고, 자리 배치와 예약 손님을 함께 둔다.
 * 좌석 종류를 누르면 자리와 손님이 함께 걸러진다. 색은 그 가게의 응원 구역을 따른다.
 */
export function OwnerHomePage() {
  const { shopId = '' } = useParams()
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: today } = useToday(shopId)
  const { data: forecasts } = useOwnerForecasts(shopId)
  const { data: reports } = useShopReports(shopId)
  const [picked, setPicked] = useState<number>()
  const shop = board.data?.shops.find(({ id }) => id === shopId)
  if (!demo || !board.data || !shop) return <Pending {...board} />

  const { game } = board.data
  const { offered, rate } = fillOf([shop])
  const seats = seatsOf([shop])
  const teams = seats.reduce((sum, seat) => sum + seat.reserved, 0)
  const hasStarted = isStarted(game, demo.now)
  const guests = today?.game?.id === game.id ? today.reservations : []
  const wanted = forecasts?.find(({ id }) => id === game.id)?.forecast.shop_recommended_seats
  const result = reports?.find((report) => report.game.id === game.id)?.numbers
  const base = `/owner/${shopId}`

  return (
    <>
      <GameTitle
        title={
          result
            ? `손님 ${formatNumber(result.seated)}명이 다녀갔어요`
            : teams > 0
              ? `${teams}팀이 예약했어요`
              : offered > 0
                ? '아직 예약이 없어요'
                : '아직 자리를 내놓지 않았어요'
        }
        game={game}
      />
      <Summary
        seats={seats}
        guests={guests}
        offered={offered}
        rate={rate}
        wanted={wanted}
        result={result}
        picked={picked}
        onPick={setPicked}
      />
      <LiveLine />

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[1.4fr_1fr]">
        <Panel
          title="자리 배치"
          aside={
            !hasStarted && (
              <Link to={`${base}/seats`} className={buttonClass('small', 'min-h-9! text-ink')}>
                자리 고치기
              </Link>
            )
          }
        >
          <FloorPlan seats={seats} guests={guests} focus={picked} />
        </Panel>
        <Panel
          title={result ? '다녀간 손님' : picked ? `${picked}인석 예약 손님` : '예약 손님'}
          aside={
            (result || guests.length > 0) && (
              <Link to={`${base}/${result ? 'report' : 'today'}`} className={buttonClass('small', 'min-h-9! text-ink')}>
                {result ? '리포트 보기' : '모두 보기'}
              </Link>
            )
          }
        >
          {result ? (
            <ShareBar
              hasNames
              parts={[
                { key: 'seated', label: '온 손님', value: result.seated, text: `${result.seated}명`, look: 'bg-tone' },
                {
                  key: 'missed',
                  label: '안 온 손님',
                  value: result.reserved - result.seated,
                  text: `${result.reserved - result.seated}명`,
                  look: 'bg-[#ccd1d8]',
                },
              ]}
            />
          ) : (
            <GuestList guests={guests.filter(({ seat_size }) => !picked || seat_size === picked)} />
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

      <Audience
        className="mt-3"
        wantedOf={(id) => forecasts?.find((game) => game.id === id)?.forecast.shop_recommended_seats}
      />
    </>
  )
}

/** 아직 오지 않은 손님을 먼저 보인다. */
function GuestList({ guests }: { guests: ReservationGuest[] }) {
  if (guests.length === 0) return <p className="py-8 text-center text-muted">예약한 손님이 없어요</p>
  const list = guests.toSorted((a, b) => Number(b.status === 'reserved') - Number(a.status === 'reserved'))
  return (
    <ul>
      {list.slice(0, SHOWN).map(({ id, number, party_size, seat_size, arrive_by, food_amount, status }) => (
        <li key={id} className="flex min-h-12 items-center gap-3 border-rule not-first:border-t">
          <strong className="w-9 shrink-0 text-lg text-tone">{number}번</strong>
          <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-soft">
            {party_size}명, {seat_size}인석
            {status === 'reserved' && `, ${formatTime(arrive_by)}까지`}
            {food_amount !== null && `, ${formatWon(food_amount)}`}
          </span>
          <GuestStatus status={status} />
        </li>
      ))}
      {list.length > SHOWN && (
        <li className="border-t border-rule pt-3 text-[0.9375rem] text-muted">{list.length - SHOWN}팀 더 있어요</li>
      )}
    </ul>
  )
}

interface SummaryProps {
  seats: { size: number; count: number; reserved: number }[]
  guests: ReservationGuest[]
  offered: number
  rate: number
  wanted?: number
  /** 리포트가 나온 뒤의 숫자 */
  result?: ReportNumbers
  /** 고른 좌석 종류. 없으면 전체 */
  picked?: number
  onPick: (size: number | undefined) => void
}

/** 예매율 하나와, 좌석 종류를 줄로 견준 기록지. 줄을 누르면 아래가 그 좌석으로 걸러진다. */
function Summary({ seats, guests, offered, rate, wanted, result, picked, onPick }: SummaryProps) {
  const isIn = ({ status }: ReservationGuest) => status === 'seated' || status === 'paid'
  const lines = [
    ...seats.map(({ size, count, reserved }) => ({
      size,
      name: `${size}인석`,
      count,
      reserved,
      seated: guests.filter((guest) => guest.seat_size === size && isIn(guest)).length,
      rate: Math.round((reserved / Math.max(count, 1)) * 100),
    })),
    {
      size: undefined,
      name: '전체',
      count: seats.reduce((sum, { count }) => sum + count, 0),
      reserved: seats.reduce((sum, { reserved }) => sum + reserved, 0),
      seated: guests.filter(isIn).length,
      rate,
    },
  ]
  const { count, reserved, seated } = lines[lines.length - 1]
  // 손님 하나하나는 경기가 끝날 때까지만 나온다.
  const hasSeated = !result

  return (
    <section className="panel grid lg:grid-cols-[17rem_1fr]" aria-label="좌석 종류별 예매">
      <div className="flex items-end justify-between gap-4 border-rule p-5 max-lg:border-b lg:block lg:border-r lg:p-7">
        <div>
          <p className="text-soft">예매율</p>
          <p className="text-[3.5rem] leading-none font-bold tracking-[-0.04em] text-tone lg:mt-1 lg:text-[5rem]">
            {rate}
            <span className="text-[0.5em]">%</span>
          </p>
        </div>
        <dl className="text-right text-[0.9375rem] lg:mt-6 lg:text-left">
          {result ? (
            <>
              <dt className="text-muted">음식값</dt>
              <dd className="text-xl font-bold">{formatWon(result.payment_amount)}</dd>
              <dd className="text-muted">결제 {formatNumber(result.payment_count)}건</dd>
            </>
          ) : (
            <>
              <dt className="text-muted">우리 가게에 알맞은 자리</dt>
              <dd className="text-xl font-bold">{wanted === undefined ? '아직' : `${formatNumber(wanted)}자리`}</dd>
              <dd className="text-muted">지금 {formatNumber(offered)}자리를 냈어요</dd>
            </>
          )}
        </dl>
      </div>

      <div className="min-w-0 p-5 lg:p-7">
        <ShareBar
          parts={[
            { key: 'seated', label: '입장', value: seated, text: `${seated}팀`, look: 'bg-tone' },
            {
              key: 'reserved',
              label: '예약',
              value: reserved - seated,
              text: `${reserved - seated}팀`,
              look: hasSeated ? 'bg-tone/45' : 'bg-tone',
            },
            { key: 'open', label: '남은 좌석', value: count - reserved, text: `${count - reserved}개`, look: 'bg-[#dde1e6]' },
          ]}
        />
        <table className="mt-4 w-full text-right">
          <thead className="text-[0.8125rem] text-muted sm:text-sm [&_th]:pb-2 [&_th]:font-medium">
            <tr className="border-b border-ink">
              <th scope="col" className="text-left">
                좌석
              </th>
              <th scope="col">내놓음</th>
              <th scope="col">예약</th>
              {hasSeated && <th scope="col">입장</th>}
              <th scope="col">남음</th>
              <th scope="col" className="sm:w-52">
                예매율
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr
                key={line.name}
                onClick={() => onPick(line.size === picked ? undefined : line.size)}
                className={`h-12 cursor-pointer border-rule text-lg not-first:border-t hover:bg-chalk ${line.size === picked ? 'font-bold' : ''} ${picked && line.size !== picked ? 'text-muted' : ''}`}
              >
                <th scope="row" className="text-left text-base">
                  <button type="button" aria-pressed={line.size === picked} className="min-h-11 font-[inherit]">
                    {line.name}
                  </button>
                </th>
                <td>{line.count}</td>
                <td>{line.reserved}</td>
                {hasSeated && <td>{line.seated}</td>}
                <td>{line.count - line.reserved}</td>
                <td>
                  <span className="flex items-center justify-end gap-3">
                    <span className="w-28 max-sm:hidden">
                      <OccupancyBar value={line.rate} />
                    </span>
                    <strong className="w-14 text-ink">
                      {line.count === 0 ? '–' : line.rate === 100 ? '매진' : `${line.rate}%`}
                    </strong>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
