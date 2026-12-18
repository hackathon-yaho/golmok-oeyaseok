import type { GameRef, ReportNumbers } from '../api/types'
import { formatDate, formatNumber, formatWon } from '../lib/format'
import { Choice, Panel, Stat } from './ui'

interface GamePickerProps {
  games: GameRef[]
  value: string
  onChange: (gameId: string) => void
}

export function GamePicker({ games, value, onChange }: GamePickerProps) {
  return (
    <Choice
      legend="경기"
      name="report-game"
      options={games.map((game) => ({
        value: game.id,
        label: `${formatDate(game.start_at)} ${game.away} vs ${game.home}`,
      }))}
      value={value}
      onChange={onChange}
      isWrapping
    />
  )
}

/** 착석률 막대. 숫자는 늘 옆에 함께 쓴다. */
export function OccupancyBar({ value }: { value: number }) {
  return (
    <span aria-hidden="true" className="block h-2.5 w-full rounded-r-sm bg-fence-soft">
      <span
        className="block h-full rounded-r-sm bg-grass"
        style={{ width: `${Math.min(value, 100)}%` }}
      />
    </span>
  )
}

/** 외야석과 바로 앉을 자리의 합계. 서울시 리포트와 내 가게 리포트가 함께 쓴다. */
export function ReportSummary({ numbers }: { numbers: ReportNumbers }) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <Panel className="p-5 md:p-6">
        <h2 className="font-bold">외야석 착석률</h2>
        {numbers.occupancy === null ? (
          <p className="mt-2 text-muted">내놓은 자리가 없습니다.</p>
        ) : (
          <>
            <p className="my-2 text-4xl font-bold text-grass-dark">{numbers.occupancy}%</p>
            <OccupancyBar value={numbers.occupancy} />
            <p className="mt-3 text-sm text-muted">
              내놓은 {formatNumber(numbers.offered)}명 자리에 {formatNumber(numbers.seated)}명이
              앉았습니다.
            </p>
          </>
        )}
      </Panel>
      <Panel className="p-5 md:p-6">
        <h2 className="font-bold">외야석</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <Stat label="예약">{formatNumber(numbers.reserved)}명</Stat>
          <Stat label="결제">{formatNumber(numbers.payment_count)}건</Stat>
          <Stat label="결제액">{formatWon(numbers.payment_amount)}</Stat>
        </dl>
      </Panel>
      <Panel className="p-5 md:p-6">
        <h2 className="font-bold">바로 앉을 자리</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <Stat label="배정">{formatNumber(numbers.walk_in_assigned)}명</Stat>
          <Stat label="착석">{formatNumber(numbers.walk_in_seated)}명</Stat>
          <Stat label="결제액">{formatWon(numbers.walk_in_payment_amount)}</Stat>
        </dl>
      </Panel>
    </div>
  )
}
