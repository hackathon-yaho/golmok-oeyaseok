import type { ReactNode } from 'react'

interface Bar {
  key: string
  label: ReactNode
  value: number
  /** 막대 끝에 쓰는 값. 막대는 길이만 보이므로 값은 늘 글로 쓴다 */
  text: string
}

/** 가로 막대. 이름이 길거나 줄 세워 견줄 때 쓴다. */
export function BarList({ bars, max = Math.max(...bars.map(({ value }) => value), 1) }: { bars: Bar[]; max?: number }) {
  return (
    <ul className="grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-3 sm:gap-x-4">
      {bars.map(({ key, label, value, text }) => (
        <li key={key} className="col-span-3 grid grid-cols-subgrid items-center">
          <span className="max-w-32 truncate text-[0.9375rem] sm:max-w-44">{label}</span>
          <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-chalk-deep">
            <span
              className="block h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
            />
          </span>
          <span className="text-right text-[0.9375rem] font-semibold whitespace-nowrap">{text}</span>
        </li>
      ))}
    </ul>
  )
}

interface Column {
  key: string
  label: string
  value: number
  text: string
  /** 마우스를 올리면 보이는 자세한 값 */
  title?: string
  isMain?: boolean
}

interface ColumnsProps {
  columns: Column[]
  /** 견줄 기준. 점선으로 긋는다 */
  line?: number
}

/** 세로 막대. 때를 따라 견줄 때 쓴다. 0 아래의 값은 아래로 내려간다. */
export function Columns({ columns, line }: ColumnsProps) {
  const values = columns.map(({ value }) => value)
  const top = Math.max(...values, line ?? 0, 0)
  const bottom = Math.min(...values, 0)
  const span = top - bottom || 1
  const at = (value: number) => `${((value - bottom) / span) * 100}%`
  return (
    <div>
      {/* 막대 위와 아래에 값을 쓸 자리를 남긴다. */}
      <div className={`pt-6 ${bottom < 0 ? 'pb-6' : ''}`}>
        <div className="relative h-44">
          <span aria-hidden="true" className="absolute inset-x-0 border-t border-black/25" style={{ bottom: at(0) }} />
          {line !== undefined && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 border-t-2 border-dashed border-ink/70"
              style={{ bottom: at(line) }}
            />
          )}
          <ul className="relative flex h-full gap-1.5 sm:gap-3">
            {columns.map(({ key, label, value, text, title, isMain = true }) => (
              <li key={key} title={title} className="relative flex-1">
                <span className="sr-only">
                  {label} {title ?? text}
                </span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 mx-auto max-w-11 ${value < 0 ? 'rounded-b' : 'rounded-t'} ${isMain ? 'bg-accent' : 'bg-faint'}`}
                  style={{ bottom: at(Math.min(value, 0)), height: `${(Math.abs(value) / span) * 100}%` }}
                >
                  <span
                    className={`absolute left-1/2 -translate-x-1/2 bg-white px-0.5 text-[0.8125rem] leading-tight font-semibold whitespace-nowrap ${value < 0 ? 'top-full mt-0.5' : 'bottom-full mb-0.5'}`}
                  >
                    {text}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p aria-hidden="true" className="mt-1.5 flex gap-1.5 sm:gap-3">
        {columns.map(({ key, label }) => (
          <span key={key} className="min-w-0 flex-1 text-center text-[0.8125rem] whitespace-nowrap text-muted">
            {label}
          </span>
        ))}
      </p>
    </div>
  )
}

const RADIUS = 42
const ROUND = 2 * Math.PI * RADIUS

/** 비율 하나를 크게 보이는 고리. 짙은 바탕에 놓는다. */
export function Donut({ value, label }: { value: number; label: string }) {
  const filled = (Math.min(Math.max(value, 0), 100) / 100) * ROUND
  return (
    <div className="relative mx-auto size-44 lg:size-52">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="10" className="stroke-white/15" />
        {filled > 0 && (
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${ROUND}`}
            className="stroke-white transition-[stroke-dasharray] duration-700"
          />
        )}
      </svg>
      <p className="absolute inset-0 grid place-content-center text-center">
        <strong className="text-5xl leading-none font-bold tracking-tight">
          {value}
          <span className="text-2xl">%</span>
        </strong>
        <span className="mt-1.5 text-[0.9375rem] text-white/80">{label}</span>
      </p>
    </div>
  )
}

interface FunnelProps {
  steps: { label: string; value: number; text: string }[]
}

/** 위에서 아래로 줄어드는 흐름. 첫 단계를 전부로 보고, 단계마다 얼마나 남았는지 보인다. */
export function Funnel({ steps }: FunnelProps) {
  const whole = Math.max(steps[0]?.value ?? 0, 1)
  return (
    <ol className="grid gap-2">
      {steps.map(({ label, value, text }, i) => {
        const share = Math.round((value / whole) * 100)
        return (
          <li key={label} className="relative flex min-h-14 items-center justify-between overflow-hidden rounded-xl bg-chalk px-4">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 rounded-xl bg-accent transition-[width] duration-500"
              style={{ width: `${Math.min(share, 100)}%`, opacity: 0.16 + i * 0.1 }}
            />
            <span className="relative font-semibold">{label}</span>
            <span className="relative text-lg font-bold">
              {text}
              {i > 0 && <span className="ml-2 text-sm font-semibold text-soft">{share}%</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** 골목의 가게를 줄 세우고 우리 가게만 짙게. 다른 가게의 이름은 쓰지 않는다. */
export function RankColumns({ values, mine }: { values: number[]; mine: number }) {
  const sorted = values.toSorted((a, b) => b - a)
  const at = sorted.indexOf(mine)
  return (
    <div aria-hidden="true" className="flex h-36 items-end gap-1 pt-6 sm:gap-1.5">
      {sorted.map((value, i) => (
        <span
          key={i}
          className={`relative flex-1 rounded-t ${i === at ? 'bg-accent' : 'bg-chalk-deep'}`}
          style={{ height: `${Math.max(value, 3)}%` }}
        >
          {i === at && (
            <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-sm font-bold whitespace-nowrap text-accent">
              {mine}%
            </span>
          )}
        </span>
      ))}
    </div>
  )
}
