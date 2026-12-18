import { useState } from 'react'
import { useFlow, useFlowMonths } from '../api/queries'
import type { StreetFlow } from '../api/types'
import { FlowTrend } from '../components/FlowTrend'
import { Notice, Pending } from '../components/Notice'
import { Choice, PageTitle } from '../components/ui'
import { formatMonth, formatNumber } from '../lib/format'

type Measure = StreetFlow['measures'][number]

const signed = new Intl.NumberFormat('ko-KR', { signDisplay: 'exceptZero', maximumFractionDigits: 1 })

/** S-13 달별 골목 흐름 */
export function FlowPage() {
  const months = useFlowMonths()
  const [pickedMonth, setPickedMonth] = useState<string>()
  const month = pickedMonth ?? months.data?.at(-1)
  const flow = useFlow(month)
  if (!months.data) return <Pending {...months} />

  return (
    <>
      <PageTitle>달별 골목 흐름</PageTitle>
      {month === undefined ? (
        <Notice>아직 볼 수 있는 달이 없어요.</Notice>
      ) : (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 lg:gap-4">
          <FlowTrend month={month} onMonth={setPickedMonth} />
          <section className="card p-5 lg:p-6">
            <Choice
              isTab
              legend="달"
              name="flow-month"
              options={months.data.map((value) => ({ value, label: formatMonth(value) }))}
              value={month}
              onChange={setPickedMonth}
              isWrapping
            />
            <p className="mt-5 text-soft">
              막대는 골목에 있던 사람 수예요. 같은 날 다른 상권도 늘거나 줄기 때문에, 그만큼을 뺀 골목만의 차이를 함께
              보여요.
            </p>
            {flow.data ? (
              <div
                className={`mt-6 grid grid-cols-1 gap-10 transition-opacity ${flow.isPlaceholderData ? 'opacity-60' : ''}`}
              >
                {flow.data.measures.map((measure) => (
                  <MeasurePanel key={measure.label} measure={measure} />
                ))}
              </div>
            ) : (
              <Pending {...flow} />
            )}
          </section>
        </div>
      )}
    </>
  )
}

function MeasurePanel({ measure: { label, unit, comparisons } }: { measure: Measure }) {
  // 한 항목 안에서는 막대의 길이를 서로 견줄 수 있게 같은 눈금을 쓴다.
  const scale = Math.max(...comparisons.flatMap(({ value, base_value }) => [value, base_value]), 1)
  return (
    <section>
      <h2 className="text-[1.0625rem] font-bold">{label}</h2>
      {comparisons.map((comparison) => (
        <section
          key={comparison.label}
          className="mt-4 border-rule not-first-of-type:mt-6 not-first-of-type:border-t not-first-of-type:pt-6"
        >
          <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2">
            <FlowBar label={comparison.label} value={comparison.value} {...{ unit, scale }} isMain />
            <FlowBar label={comparison.base_label} value={comparison.base_value} {...{ unit, scale }} />
          </dl>
          {/* 막대의 차이와 방향이 다를 수 있다. 무엇을 뺀 값인지 늘 함께 쓴다. */}
          <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl bg-ground px-4 py-3 text-[0.9375rem] text-soft">
            다른 상권의 변화를 뺀 골목만의 차이
            <strong className="text-lg font-bold text-ink">{signed.format(comparison.difference)}%</strong>
          </p>
        </section>
      ))}
    </section>
  )
}

interface FlowBarProps {
  label: string
  value: number
  unit: string
  scale: number
  isMain?: boolean
}

function FlowBar({ label, value, unit, scale, isMain = false }: FlowBarProps) {
  return (
    <>
      <dt className={isMain ? 'font-semibold' : 'text-muted'}>{label}</dt>
      <dd className="col-span-2 grid grid-cols-subgrid items-center">
        <span
          className={`h-6 rounded-[3px] ${isMain ? 'bg-accent' : 'bg-faint'}`}
          style={{ width: `${(value / scale) * 100}%` }}
        />
        <span className={`text-right tabular-nums ${isMain ? 'font-bold' : ''}`}>
          {formatNumber(value)}
          {unit}
        </span>
      </dd>
    </>
  )
}
