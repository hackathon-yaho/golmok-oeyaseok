import type { ReactNode } from 'react'
import { useFlowMonths, useFlows } from '../api/queries'
import { formatMonth } from '../lib/format'
import { Columns } from './Charts'
import { Panel } from './Panel'

const signed = new Intl.NumberFormat('ko-KR', { signDisplay: 'exceptZero', maximumFractionDigits: 1 })

/** 달마다 경기 날 골목이 얼마나 더 붐볐는지. 비교 상권의 변화를 뺀 차이다. 자료가 없으면 이 칸만 없다. */
export function FlowTrend({ aside }: { aside?: ReactNode }) {
  const { data: months = [] } = useFlowMonths()
  const flows = useFlows(months)
  const columns = flows.flatMap(({ month, measures }) => {
    const comparison = measures.at(0)?.comparisons.at(0)
    return comparison
      ? {
          key: month,
          label: formatMonth(month),
          value: comparison.difference,
          text: `${signed.format(comparison.difference)}%`,
          title: `${comparison.label}이 ${comparison.base_label}보다 ${signed.format(comparison.difference)}%`,
          isMain: comparison.difference > 0,
        }
      : []
  })
  if (columns.length === 0) return null
  return (
    <Panel title="경기 날 골목 인구 변화" aside={aside}>
      <Columns columns={columns} />
      <p className="mt-3 text-sm text-muted">
        경기 없는 날과 견준 {flows[0].measures[0].label}예요. 비교 상권의 변화는 뺐어요.
      </p>
    </Panel>
  )
}
