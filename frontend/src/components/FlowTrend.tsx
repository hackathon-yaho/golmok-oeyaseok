import { useState } from 'react'
import { useFlowMonths, useFlows } from '../api/queries'
import { formatMonth, formatNumber } from '../lib/format'
import { Columns, Lines } from './Charts'
import { Panel, Segmented } from './Panel'

const signed = new Intl.NumberFormat('ko-KR', { signDisplay: 'exceptZero', maximumFractionDigits: 1 })

interface Props {
  /** 골목 흐름 화면에서는 달을 누르면 그 달의 자세한 값으로 간다 */
  month?: string
  onMonth?: (month: string) => void
}

/** 달마다 경기 날 골목이 얼마나 더 붐볐는지. 사람 수와, 다른 상권의 변화를 뺀 차이를 오간다. 자료가 없으면 이 칸만 없다. */
export function FlowTrend({ month, onMonth }: Props) {
  const { data: months = [] } = useFlowMonths()
  const [view, setView] = useState<'difference' | 'people'>('difference')
  const flows = useFlows(months).flatMap((flow) => {
    const measure = flow.measures.at(0)
    const comparison = measure?.comparisons.at(0)
    return measure && comparison ? { month: flow.month, name: measure.label, unit: measure.unit, ...comparison } : []
  })
  if (flows.length === 0) return null

  const { name, unit, label, base_label } = flows[0]
  return (
    <Panel
      title="경기 날 골목 인구"
      aside={
        <Segmented
          legend="무엇을 볼지"
          name="flow-view"
          options={[
            { value: 'difference', label: '차이' },
            { value: 'people', label: '사람 수' },
          ]}
          value={view}
          onChange={setView}
        />
      }
    >
      {view === 'difference' ? (
        <Columns
          selected={month}
          onSelect={onMonth}
          columns={flows.map((flow) => ({
            key: flow.month,
            label: formatMonth(flow.month),
            value: flow.difference,
            text: `${signed.format(flow.difference)}%`,
            tip: (
              <>
                <strong className="block">{signed.format(flow.difference)}%</strong>
                다른 상권의 변화를 뺀 차이
              </>
            ),
            isMain: flow.difference > 0,
          }))}
        />
      ) : (
        <Lines
          labels={flows.map((flow) => formatMonth(flow.month))}
          lines={[
            { name: label, values: flows.map(({ value }) => value) },
            { name: base_label, values: flows.map(({ base_value }) => base_value) },
          ]}
          format={(value) => `${formatNumber(value)}${unit}`}
          selected={month ? flows.findIndex((flow) => flow.month === month) : undefined}
          onSelect={(i) => onMonth?.(flows[i].month)}
        />
      )}
      <p className="mt-3 text-sm text-muted">
        {view === 'difference'
          ? `${name}를 경기 없는 날과 견주고, 같은 날 다른 상권이 변한 만큼을 뺀 값이에요.`
          : `${name}의 달 평균이에요.`}
      </p>
    </Panel>
  )
}
