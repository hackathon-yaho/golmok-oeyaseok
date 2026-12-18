import type { ReactNode } from 'react'
import type { Side } from '../api/types'

interface PanelProps {
  title: ReactNode
  /** 제목 오른쪽에 둘 것 */
  aside?: ReactNode
  children: ReactNode
  className?: string
}

/** 관리 화면의 흰 칸 하나. 한 칸에 이야기 하나만 담는다. */
export function Panel({ title, aside, children, className = '' }: PanelProps) {
  return (
    <section className={`panel min-w-0 p-5 lg:p-6 ${className}`}>
      <div className="mb-5 flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="text-[1.0625rem] font-bold">{title}</h2>
        {aside && <div className="shrink-0 text-[0.9375rem] text-muted">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

interface StatItem {
  label: string
  value: ReactNode
  /** 값이 무엇을 뜻하는지 한 줄로 */
  note?: ReactNode
  /** 비율(%)이면 값 아래에 막대로도 보인다 */
  rate?: number
}

/** 맨 위의 숫자들. 칸을 따로 띄우지 않고 선으로만 나눈다. */
export function Stats({ items }: { items: StatItem[] }) {
  return (
    <dl className="panel grid grid-cols-2 gap-px overflow-hidden bg-rule! lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
      {items.map(({ label, value, note, rate }) => (
        <div key={label} className="min-w-0 bg-white p-4 lg:px-6 lg:py-5">
          <dt className="text-[0.9375rem] text-soft">{label}</dt>
          <dd className="mt-1 text-2xl leading-tight font-bold tracking-tight lg:text-[1.875rem]">{value}</dd>
          {rate !== undefined && (
            <dd aria-hidden="true" className="mt-2.5 h-1.5 bg-chalk-deep">
              <span className="block h-full bg-tone transition-[width] duration-500" style={{ width: `${rate}%` }} />
            </dd>
          )}
          {note && <dd className="mt-1.5 text-sm text-muted">{note}</dd>}
        </div>
      ))}
    </dl>
  )
}

interface SegmentedProps<T extends string> {
  legend: string
  name: string
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
}

/** 몇 가지 가운데 하나를 고르는 작은 단추. 그래프와 목록을 그 자리에서 바꿔 볼 때 쓴다. */
export function Segmented<T extends string>({ legend, name, options, value, onChange }: SegmentedProps<T>) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="inline-flex rounded-lg bg-[#e6e9ed] p-0.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-3 text-[0.9375rem] font-medium whitespace-nowrap text-soft transition-colors hover:text-ink has-checked:bg-white has-checked:font-bold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-ink"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** 응원 구역의 색. 이름 옆에 붙인다. */
export function SideDot({ side }: { side: Side }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2.5 shrink-0 rounded-full ${side === 'home' ? 'bg-home' : 'bg-away'}`}
    />
  )
}
