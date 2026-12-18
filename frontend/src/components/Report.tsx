import type { GameRef, ReportNumbers } from '../api/types'
import { formatDate, formatNumber, formatWon } from '../lib/format'
import { Choice, SectionTitle, Stat } from './ui'

interface GamePickerProps {
  games: GameRef[]
  value: string
  onChange: (gameId: string) => void
}

export function GamePicker({ games, value, onChange }: GamePickerProps) {
  return (
    <Choice
      isTab
      legend="경기"
      name="report-game"
      options={games.map((game) => ({
        value: game.id,
        label: `${formatDate(game.start_at)} ${game.home} 대 ${game.away}`,
      }))}
      value={value}
      onChange={onChange}
      isWrapping
    />
  )
}

/** 자리가 찬 비율 막대. 숫자는 늘 옆에 함께 쓴다. */
export function OccupancyBar({ value }: { value: number }) {
  return (
    <span aria-hidden="true" className="block h-2 w-full rounded-xs bg-chalk-deep">
      <span
        className="block h-full rounded-xs bg-ink"
        style={{ width: `${Math.min(value, 100)}%` }}
      />
    </span>
  )
}

/** 외야석과 바로 앉을 자리의 합계. 서울시 리포트와 내 가게 리포트가 함께 쓴다. 놓인 자리의 폭에 맞춰 나눈다. */
export function ReportSummary({ numbers }: { numbers: ReportNumbers }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-8 @3xl:grid-cols-3 @3xl:gap-14">
        <section>
          <SectionTitle>자리가 찬 비율</SectionTitle>
          {numbers.occupancy === null ? (
            <p className="mt-2 text-muted">내놓은 자리가 없어요.</p>
          ) : (
            <>
              <p className="mt-1 mb-3 text-4xl font-bold tracking-tight">{numbers.occupancy}%</p>
              <OccupancyBar value={numbers.occupancy} />
              <p className="mt-3 text-[0.9375rem] text-muted">
                내놓은 {formatNumber(numbers.offered)}자리에 {formatNumber(numbers.seated)}명이
                앉았어요.
              </p>
            </>
          )}
        </section>
        <section>
          <SectionTitle>예약하고 온 손님</SectionTitle>
          <dl className="mt-2">
            <Stat label="예약">{formatNumber(numbers.reserved)}명</Stat>
            <Stat label="결제">{formatNumber(numbers.payment_count)}건</Stat>
            <Stat label="음식값">{formatWon(numbers.payment_amount)}</Stat>
          </dl>
        </section>
        <section>
          <SectionTitle>경기 중에 바로 온 손님</SectionTitle>
          <dl className="mt-2">
            <Stat label="안내한 손님">{formatNumber(numbers.walk_in_assigned)}명</Stat>
            <Stat label="앉은 손님">{formatNumber(numbers.walk_in_seated)}명</Stat>
            <Stat label="음식값">{formatWon(numbers.walk_in_payment_amount)}</Stat>
          </dl>
        </section>
      </div>
    </div>
  )
}
