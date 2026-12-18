import { useState } from 'react'
import { useFlowMonths, useFlows } from '../api/queries'
import { formatMonth, formatNumber } from '../lib/format'
import { Dumbbells } from './Charts'
import { Panel, Segmented } from './Panel'

const signed = new Intl.NumberFormat('ko-KR', { signDisplay: 'exceptZero', maximumFractionDigits: 1 })

interface Props {
  className?: string
  /** 골목 흐름 화면에서는 달을 누르면 그 달의 자세한 값으로 간다 */
  month?: string
  onMonth?: (month: string) => void
}

/** 달마다 경기 날 골목에 사람이 얼마나 더 있었는지. 무엇과 무엇을 견줄지는 서버가 준 것 가운데 고른다. 자료가 없으면 이 칸만 없다. */
export function FlowTrend({ className, month, onMonth }: Props) {
  const { data: months = [] } = useFlowMonths()
  const [picked, setPicked] = useState<string>()
  const flows = useFlows(months).flatMap(({ month, measures: [measure] }) => (measure ? { month, measure } : []))
  const names = flows.at(0)?.measure.comparisons.map(({ label }) => label) ?? []
  const name = picked ?? names.at(0)
  const rows = flows.flatMap(({ month, measure }) => {
    const comparison = measure.comparisons.find(({ label }) => label === name)
    return comparison ? { month, ...comparison } : []
  })
  if (rows.length === 0) return null

  const { label: title, unit } = flows[0].measure
  return (
    <Panel
      title={title}
      className={className}
      aside={
        names.length > 1 && (
          <Segmented
            legend="무엇을 견줄지"
            name="flow-view"
            options={names.map((value) => ({ value, label: value }))}
            value={name!}
            onChange={setPicked}
          />
        )
      }
    >
      <Dumbbells
        names={[rows[0].base_label, rows[0].label]}
        textName="골목만"
        format={(value) => `${formatNumber(value)}${unit}`}
        selected={month}
        onSelect={onMonth}
        rows={rows.map((row) => ({
          key: row.month,
          label: formatMonth(row.month),
          from: row.base_value,
          to: row.value,
          text: `${signed.format(row.difference)}%`,
          isUp: row.difference > 0,
        }))}
      />
      <p className="mt-4 text-sm text-muted">‘골목만’은 같은 날 다른 상권이 변한 만큼을 뺀 차이예요.</p>
    </Panel>
  )
}
