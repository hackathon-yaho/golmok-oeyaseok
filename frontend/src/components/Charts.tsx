import { useState, type ReactNode } from 'react'

/**
 * 관리 화면의 그래프. 마우스를 올리거나, 누르거나, 키보드로 옮기면 자세한 값이 뜬다.
 * 강조는 잔디색 하나로 하고 견주는 쪽은 회색이다. 값은 늘 글로도 쓴다.
 */

/** 표시 하나를 고르는 일. 올린 동안, 키보드로 온 동안, 폰에서는 누른 뒤 자세히 보인다. */
function useActive<T>() {
  const [active, setActive] = useState<T>()
  const on = (key: T) => ({
    onPointerEnter: () => setActive(key),
    onPointerLeave: () => setActive(undefined),
    onFocus: () => setActive(key),
    onBlur: () => setActive(undefined),
  })
  return { active, on }
}

/** 표시 위에 뜨는 말. 양 끝에서는 상자 밖으로 나가지 않게 안쪽으로 붙인다. */
function Tip({ at = 0.5, className = '', children }: { at?: number; className?: string; children: ReactNode }) {
  const side = at < 0.25 ? 'left-0' : at > 0.75 ? 'right-0' : 'left-1/2 -translate-x-1/2'
  return (
    <span
      className={`pointer-events-none absolute z-20 rounded-lg bg-ink px-3 py-2 text-left text-sm leading-snug font-normal whitespace-nowrap text-white shadow-lg ${side} ${className}`}
    >
      {children}
    </span>
  )
}

export interface Bar {
  key: string
  label: ReactNode
  value: number
  /** 막대 끝에 쓰는 값. 막대는 길이만 보이므로 값은 늘 글로 쓴다 */
  text: string
}

interface BarListProps {
  bars: Bar[]
  max?: number
  selected?: string
  /** 주면 줄을 눌러 고를 수 있다 */
  onSelect?: (key: string) => void
}

/** 가로 막대. 이름이 길거나 줄 세워 견줄 때 쓴다. */
export function BarList({ bars, max = Math.max(...bars.map(({ value }) => value), 1), selected, onSelect }: BarListProps) {
  return (
    <ul className={`grid grid-cols-[auto_1fr_auto] gap-x-3 sm:gap-x-4 ${onSelect ? '-mx-2' : 'gap-y-3'}`}>
      {bars.map(({ key, label, value, text }) => {
        const row = (
          <>
            <span className="max-w-36 truncate text-left text-[0.9375rem] sm:max-w-52">{label}</span>
            <span aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-chalk-deep">
              <span
                className="block h-full origin-left animate-grow-x rounded-full bg-accent transition-[width] duration-500"
                style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
              />
            </span>
            <span className="text-right text-[0.9375rem] font-semibold whitespace-nowrap">{text}</span>
          </>
        )
        return (
          <li key={key} className="col-span-3 grid grid-cols-subgrid items-center">
            {onSelect ? (
              <button
                type="button"
                aria-pressed={key === selected}
                onClick={() => onSelect(key)}
                className="col-span-3 grid min-h-9 grid-cols-subgrid items-center rounded-lg px-2 transition-colors hover:bg-chalk focus-visible:-outline-offset-2 aria-pressed:bg-accent-soft"
              >
                {row}
              </button>
            ) : (
              row
            )}
          </li>
        )
      })}
    </ul>
  )
}

interface StackBarsProps {
  /** 앞에서부터 짙은 쪽, 옅은 쪽의 이름 */
  names: [string, string]
  rows: { key: string; label: string; filled: number; rest: number; unit: string }[]
}

/** 전체 길이로 크기를, 나뉜 곳으로 얼마나 찼는지를 함께 보인다. */
export function StackBars({ names, rows }: StackBarsProps) {
  const { active, on } = useActive<string>()
  const max = Math.max(...rows.map(({ filled, rest }) => filled + rest), 1)
  return (
    <div>
      <ul className="grid gap-4">
        {rows.map(({ key, label, filled, rest, unit }) => {
          const whole = filled + rest
          const share = whole > 0 ? Math.round((filled / whole) * 100) : 0
          return (
            <li key={key}>
              <p className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
                <span className="font-semibold">{label}</span>
                <span className="text-muted">
                  <strong className="text-ink">{filled}</strong> / {whole}
                  {unit}
                </span>
              </p>
              <button
                type="button"
                aria-label={`${label} ${names[0]} ${filled}${unit}, ${names[1]} ${rest}${unit}`}
                {...on(key)}
                className="relative mt-1.5 flex h-7 w-full gap-0.5"
              >
                {filled > 0 && (
                  <span
                    className="origin-left animate-grow-x rounded-md bg-accent transition-[width] duration-500"
                    style={{ width: `${(filled / max) * 100}%` }}
                  />
                )}
                {rest > 0 && (
                  <span
                    className="rounded-md bg-chalk-deep transition-[width] duration-500"
                    style={{ width: `${(rest / max) * 100}%` }}
                  />
                )}
                {active === key && (
                  <Tip at={0} className="bottom-full mb-1.5">
                    <strong>{share}%</strong> 찼고 {rest > 0 ? `${rest}${unit} 남았어요` : '남은 것이 없어요'}
                  </Tip>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      <p aria-hidden="true" className="mt-4 flex gap-4 text-sm text-soft">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-accent" />
          {names[0]}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-chalk-deep" />
          {names[1]}
        </span>
      </p>
    </div>
  )
}

interface Column {
  key: string
  label: string
  value: number
  text: string
  /** 올리거나 눌렀을 때 뜨는 자세한 값 */
  tip?: ReactNode
  isMain?: boolean
}

interface ColumnsProps {
  columns: Column[]
  /** 견줄 기준. 점선으로 긋는다 */
  line?: number
  selected?: string
  onSelect?: (key: string) => void
}

/** 세로 막대. 때를 따라 견줄 때 쓴다. 0 아래의 값은 아래로 내려간다. */
export function Columns({ columns, line, selected, onSelect }: ColumnsProps) {
  const { active, on } = useActive<string>()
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
            {columns.map(({ key, label, value, text, tip, isMain = true }, i) => {
              const isOn = selected === undefined ? isMain : key === selected
              return (
                <li
                  key={key}
                  className={`relative flex-1 transition-opacity ${active !== undefined && active !== key ? 'opacity-45' : ''}`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 mx-auto max-w-11 animate-grow-y transition-colors ${value < 0 ? 'origin-top rounded-b' : 'origin-bottom rounded-t'} ${isOn ? 'bg-accent' : 'bg-faint'}`}
                    style={{ bottom: at(Math.min(value, 0)), height: `${(Math.abs(value) / span) * 100}%` }}
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 -translate-x-1/2 bg-white px-0.5 text-[0.8125rem] leading-tight font-semibold whitespace-nowrap ${value < 0 ? 'mt-0.5' : 'mb-0.5'}`}
                    style={value < 0 ? { top: `${100 - ((value - bottom) / span) * 100}%` } : { bottom: at(value) }}
                  >
                    {text}
                  </span>
                  {/* 막대보다 넓은 칸 전체를 누를 수 있다. */}
                  <button
                    type="button"
                    aria-label={`${label} ${text}`}
                    aria-pressed={onSelect ? key === selected : undefined}
                    {...on(key)}
                    onClick={() => onSelect?.(key)}
                    className="absolute -inset-y-6 inset-x-0 w-full rounded-lg focus-visible:outline-offset-0"
                  />
                  {tip && active === key && (
                    <Tip at={columns.length > 1 ? i / (columns.length - 1) : 0.5} className="-top-4 -translate-y-full">
                      {tip}
                    </Tip>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      <p aria-hidden="true" className="mt-1.5 flex gap-1.5 sm:gap-3">
        {columns.map(({ key, label }) => (
          <span
            key={key}
            className={`min-w-0 flex-1 text-center text-[0.8125rem] whitespace-nowrap ${key === (active ?? selected) ? 'font-bold text-ink' : 'text-muted'}`}
          >
            {label}
          </span>
        ))}
      </p>
    </div>
  )
}

interface LinesProps {
  labels: string[]
  /** 앞의 것이 강조하는 쪽, 뒤의 것이 견주는 쪽이다 */
  lines: [Line, Line]
  format: (value: number) => string
  selected?: number
  onSelect?: (index: number) => void
}

interface Line {
  name: string
  values: number[]
}

const LINE_LOOKS = [
  { stroke: 'stroke-accent', dot: 'bg-accent' },
  { stroke: 'stroke-[#8a8a8a]', dot: 'bg-[#8a8a8a]' },
]

/** 선 둘이 때를 따라 얼마나 벌어지는지. 가까운 때에 세로줄이 붙고 두 값을 함께 보인다. */
export function Lines({ labels, lines, format, selected, onSelect }: LinesProps) {
  const { active, on } = useActive<number>()
  const all = lines.flatMap(({ values }) => values)
  const step = 1000
  const low = Math.floor((Math.min(...all) - 1) / step) * step
  const high = Math.ceil((Math.max(...all) + 1) / step) * step
  const ticks = Array.from({ length: (high - low) / step + 1 }, (_, i) => low + i * step)
  const x = (i: number) => ((i + 0.5) / labels.length) * 100
  const y = (value: number) => 100 - ((value - low) / (high - low)) * 100
  return (
    <div>
      <p aria-hidden="true" className="flex gap-4 text-sm text-soft">
        {lines.map(({ name }, i) => (
          <span key={name} className="flex items-center gap-1.5">
            <span className={`h-0.5 w-4 rounded-full ${LINE_LOOKS[i].dot}`} />
            {name}
          </span>
        ))}
      </p>
      <div className="relative mt-4 ml-11 h-44">
        {ticks.map((tick) => (
          <span
            key={tick}
            aria-hidden="true"
            className="absolute inset-x-0 border-t border-black/8"
            style={{ top: `${y(tick)}%` }}
          >
            <span className="absolute top-0 -left-11 w-9 -translate-y-1/2 text-right text-xs text-muted">
              {(tick / 10_000).toFixed(1)}만
            </span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
          {lines.toReversed().map(({ name, values }, i) => (
            <polyline
              key={name}
              points={values.map((value, at) => `${x(at)},${y(value)}`).join(' ')}
              fill="none"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className={LINE_LOOKS[1 - i].stroke}
            />
          ))}
        </svg>
        {labels.map((label, i) => (
          <div key={label} className="absolute inset-y-0" style={{ left: `${x(i) - 50 / labels.length}%`, width: `${100 / labels.length}%` }}>
            {i === (active ?? selected) && (
              <span aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-ink/40" />
            )}
            {lines.map(({ name, values }, at) => (
              <span
                key={name}
                aria-hidden="true"
                className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white transition-[width,height] ${LINE_LOOKS[at].dot} ${i === (active ?? selected) ? 'size-3.5' : 'size-2.5'}`}
                style={{ top: `${y(values[i])}%` }}
              />
            ))}
            <button
              type="button"
              aria-label={`${label} ${lines.map(({ name, values }) => `${name} ${format(values[i])}`).join(', ')}`}
              {...on(i)}
              onClick={() => onSelect?.(i)}
              className="absolute inset-0 w-full rounded-lg"
            />
            {i === active && (
              <Tip at={i / Math.max(labels.length - 1, 1)} className="-top-2 -translate-y-full">
                {lines.map(({ name, values }, at) => (
                  <span key={name} className="flex items-center gap-2">
                    <span className={`h-0.5 w-3 rounded-full ${at === 0 ? 'bg-[#5fd1a3]' : 'bg-white/60'}`} />
                    <strong>{format(values[i])}</strong>
                    <span className="text-white/75">{name}</span>
                  </span>
                ))}
              </Tip>
            )}
          </div>
        ))}
      </div>
      <p aria-hidden="true" className="mt-2 ml-11 flex">
        {labels.map((label, i) => (
          <span
            key={label}
            className={`flex-1 text-center text-[0.8125rem] whitespace-nowrap ${i === (active ?? selected) ? 'font-bold text-ink' : 'text-muted'}`}
          >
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
            className="animate-ring stroke-white transition-[stroke-dasharray] duration-700"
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
          <li
            key={label}
            className="relative flex min-h-14 items-center justify-between overflow-hidden rounded-xl bg-chalk px-4"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 origin-left animate-grow-x rounded-xl bg-accent transition-[width] duration-500"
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
  const { active, on } = useActive<number>()
  const sorted = values.toSorted((a, b) => b - a)
  const at = sorted.indexOf(mine)
  const rankOf = (value: number) => 1 + sorted.filter((other) => other > value).length
  return (
    <ul className="flex h-40 items-end gap-1 pt-8 sm:gap-1.5">
      {sorted.map((value, i) => (
        <li key={i} className="relative h-full flex-1">
          <span
            aria-hidden="true"
            className={`absolute inset-x-0 bottom-0 origin-bottom animate-grow-y rounded-t transition-colors ${i === at ? 'bg-accent' : i === active ? 'bg-faint' : 'bg-chalk-deep'}`}
            style={{ height: `${Math.max(value, 3)}%` }}
          />
          {i === at && active === undefined && (
            <span
              aria-hidden="true"
              className="absolute left-1/2 mb-1 -translate-x-1/2 text-sm font-bold whitespace-nowrap text-accent"
              style={{ bottom: `${Math.max(value, 3)}%` }}
            >
              {mine}%
            </span>
          )}
          <button
            type="button"
            aria-label={`${rankOf(value)}위 ${value}%${i === at ? ', 우리 가게' : ''}`}
            {...on(i)}
            className="absolute inset-0 w-full rounded"
          />
          {i === active && (
            <Tip at={i / Math.max(sorted.length - 1, 1)} className="bottom-full -mb-6">
              <strong>{value}%</strong> {rankOf(value)}위{i === at && ', 우리 가게'}
            </Tip>
          )}
        </li>
      ))}
    </ul>
  )
}
