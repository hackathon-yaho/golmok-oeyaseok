import { useState, type ReactNode } from 'react'

/**
 * 관리 화면의 그래프. 마우스를 올리거나, 누르거나, 키보드로 옮기면 자세한 값이 뜬다.
 * 색은 뜻이 있을 때만 쓴다. 홈팀 구역은 남색, 원정팀 구역은 진홍, 구장 좌석을 넘는 관중은 주황이고 나머지는 회색이다.
 * `tone`은 바깥에서 정한 구역의 색이다(index.css의 `.tone-home`, `.tone-away`, `.tone-all`).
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
      className={`pointer-events-none absolute z-20 rounded-md bg-ink px-2.5 py-1.5 text-left text-sm leading-snug font-normal whitespace-nowrap text-white ${side} ${className}`}
    >
      {children}
    </span>
  )
}

/** 눈금을 1, 2, 5의 배수로 끊는다. */
function ticksOf(low: number, high: number, count = 4): number[] {
  const rough = Math.max(high - low, 1) / count
  const unit = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * unit).find((size) => size >= rough) ?? rough
  const first = Math.floor(low / step) * step
  const length = Math.ceil((high - first) / step) + 1
  return Array.from({ length }, (_, i) => first + i * step)
}

export interface Part {
  key: string
  label: string
  value: number
  text: string
  /** 조각의 색 */
  look: string
}

/** 띠 하나를 나눠 전체 가운데 얼마씩인지 보인다. 이름과 값은 아래에도 글로 쓴다. */
export function ShareBar({ parts, hasNames = false }: { parts: Part[]; hasNames?: boolean }) {
  const { active, on } = useActive<string>()
  const whole = Math.max(
    parts.reduce((sum, { value }) => sum + value, 0),
    1,
  )
  const shown = parts.filter(({ value }) => value > 0)
  return (
    <div>
      <div className="flex h-8 gap-0.5">
        {shown.map(({ key, label, value, text, look }, i) => {
            const before = shown.slice(0, i).reduce((sum, part) => sum + part.value, 0)
            const at = (before + value / 2) / whole
            return (
              <button
                key={key}
                type="button"
                aria-label={`${label} ${text}`}
                {...on(key)}
                className={`relative min-w-1.5 basis-0 transition-[flex-grow,opacity] duration-500 first:rounded-l last:rounded-r ${look} ${active !== undefined && active !== key ? 'opacity-40' : ''}`}
                style={{ flexGrow: value }}
              >
                {active === key && (
                  <Tip at={at} className="bottom-full mb-1.5">
                    {label} <strong>{text}</strong>, {Math.round((value / whole) * 100)}%
                  </Tip>
                )}
              </button>
            )
          })}
      </div>
      {hasNames && (
        <ul className="mt-3 flex justify-between gap-4">
          {parts.map(({ key, label, text, look }) => (
            <li key={key} className="flex items-center gap-2">
              <span aria-hidden="true" className={`size-3 rounded-[3px] ${look}`} />
              <span className="text-soft">{label}</span>
              <strong>{text}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface Column {
  key: string
  label: string
  value: number
  text: string
  /** 올리거나 눌렀을 때 뜨는 자세한 값 */
  tip: ReactNode
}

interface ColumnsProps {
  columns: Column[]
  /** 구장에 들어가는 만큼. 넘은 만큼은 주황으로 칠한다. 넘치는 경기가 없으면 모른다 */
  cap?: number
  selected?: string
  onSelect?: (key: string) => void
}

/** 세로 막대. 값은 고른 막대에만 쓰고, 나머지는 올리면 뜬다. */
export function Columns({ columns, cap, selected, onSelect }: ColumnsProps) {
  const { active, on } = useActive<string>()
  const top = Math.max(...columns.map(({ value }) => value), cap ?? 0, 1)
  const high = (value: number) => `${(value / top) * 100}%`
  return (
    <div>
      <div className="pt-7">
        <div className="relative h-48 border-b border-ink">
          {cap && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-ink"
              style={{ bottom: high(cap) }}
            />
          )}
          <ul className="flex h-full gap-1 sm:gap-2">
            {columns.map(({ key, label, value, text, tip }, i) => {
              const isOn = key === selected
              const over = cap ? Math.max(value - cap, 0) : 0
              const base = isOn ? 'bg-[#5f6875]' : 'bg-[#ccd1d8]'
              return (
                <li
                  key={key}
                  className={`relative flex-1 transition-opacity ${active !== undefined && active !== key ? 'opacity-50' : ''}`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 mx-auto max-w-12 origin-bottom animate-grow-y transition-colors ${over > 0 ? '' : 'rounded-t-[3px]'} ${base}`}
                    style={{ height: high(value - over) }}
                  />
                  {over > 0 && cap && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 mx-auto max-w-12 animate-grow-y rounded-t-[3px] bg-over transition-opacity ${isOn || active === key ? '' : 'opacity-75'}`}
                      style={{ bottom: `calc(${high(cap)} + 2px)`, height: high(over) }}
                    />
                  )}
                  {isOn && active === undefined && (
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 mb-1 -translate-x-1/2 text-sm font-bold whitespace-nowrap"
                      style={{ bottom: high(value) }}
                    >
                      {text}
                    </span>
                  )}
                  {/* 막대보다 넓은 칸 전체를 누를 수 있다. */}
                  <button
                    type="button"
                    aria-label={`${label} ${text}`}
                    aria-pressed={onSelect ? isOn : undefined}
                    {...on(key)}
                    onClick={() => onSelect?.(key)}
                    className="absolute -top-6 -bottom-7 inset-x-0 w-full rounded focus-visible:outline-offset-0"
                  />
                  {active === key && (
                    <Tip at={columns.length > 1 ? i / (columns.length - 1) : 0.5} className="-top-2 -translate-y-full">
                      {tip}
                    </Tip>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      <p aria-hidden="true" className="mt-1.5 flex gap-1 sm:gap-2">
        {columns.map(({ key, label }) => (
          <span
            key={key}
            className={`min-w-0 flex-1 text-center text-xs whitespace-nowrap sm:text-[0.8125rem] ${key === (active ?? selected) ? 'font-bold text-ink' : 'text-muted'}`}
          >
            {label}
          </span>
        ))}
      </p>
    </div>
  )
}

interface DumbbellsProps {
  /** 빈 동그라미와 채운 동그라미의 이름 */
  names: [string, string]
  /** 오른쪽 끝 값의 이름 */
  textName: string
  rows: { key: string; label: string; from: number; to: number; text: string; isUp: boolean }[]
  format: (value: number) => string
  selected?: string
  onSelect?: (key: string) => void
}

/** 두 값 사이가 얼마나 벌어졌는지 줄마다 견준다. 눈금이 0에서 시작하지 않아 막대 대신 점으로 찍는다. */
export function Dumbbells({ names, textName, rows, format, selected, onSelect }: DumbbellsProps) {
  const { active, on } = useActive<string>()
  const all = rows.flatMap(({ from, to }) => [from, to])
  const ticks = ticksOf(Math.min(...all), Math.max(...all))
  const [low, high] = [ticks[0], ticks[ticks.length - 1]]
  const x = (value: number) => ((value - low) / (high - low)) * 100
  const line = 'grid grid-cols-[2.5rem_1fr_3.5rem] items-center gap-x-3'
  return (
    <div>
      <p aria-hidden="true" className={`${line} text-[0.8125rem] text-muted`}>
        <span className="col-span-2 flex gap-4">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full border-2 border-[#8d95a0] bg-white" />
            {names[0]}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-accent" />
            {names[1]}
          </span>
        </span>
        <span className="text-right whitespace-nowrap">{textName}</span>
      </p>
      <ul className="mt-2">
        {rows.map(({ key, label, from, to, text, isUp }) => (
          <li key={key}>
            <button
              type="button"
              aria-label={`${label} ${names[0]} ${format(from)}, ${names[1]} ${format(to)}, ${textName} ${text}`}
              aria-pressed={onSelect ? key === selected : undefined}
              {...on(key)}
              onClick={() => onSelect?.(key)}
              className={`${line} -mx-2 h-11 w-[calc(100%+1rem)] rounded-md px-2 text-left transition-colors hover:bg-chalk focus-visible:-outline-offset-2 aria-pressed:bg-chalk`}
            >
              <span className="font-semibold">{label}</span>
              <span aria-hidden="true" className="relative h-full">
                {ticks.map((tick) => (
                  <span key={tick} className="absolute inset-y-0 border-l border-black/7" style={{ left: `${x(tick)}%` }} />
                ))}
                <span
                  className={`absolute top-1/2 h-1 -translate-y-1/2 transition-[left,width] duration-500 ${to >= from ? 'bg-accent/35' : 'bg-black/20'}`}
                  style={{ left: `${x(Math.min(from, to))}%`, width: `${Math.abs(x(to) - x(from))}%` }}
                />
                <span
                  className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-[2.5px] border-[#8d95a0] bg-white transition-[left] duration-500"
                  style={{ left: `${x(from)}%` }}
                />
                <span
                  className="absolute top-1/2 size-4 -translate-1/2 rounded-full bg-accent ring-2 ring-white transition-[left] duration-500"
                  style={{ left: `${x(to)}%` }}
                />
                {active === key && (
                  <Tip className="bottom-full -mb-1">
                    {names[1]} <strong>{format(to)}</strong>, {names[0]} {format(from)}
                  </Tip>
                )}
              </span>
              <span className={`text-right font-bold ${isUp ? '' : 'text-muted'}`}>{text}</span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-hidden="true" className={`${line} text-xs text-muted`}>
        <span className="relative col-start-2 h-4">
          {ticks.map((tick) => (
            <span key={tick} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${x(tick)}%` }}>
              {(tick / 10_000).toFixed(1)}만
            </span>
          ))}
        </span>
      </p>
    </div>
  )
}

interface PairBarsProps {
  groups: { key: string; label: string; bars: { key: string; name: string; filled: number; count: number; look: string }[] }[]
  /** 찬 쪽과 남은 쪽을 부르는 말 */
  unit: string
}

/** 묶음마다 막대 둘을 나란히 놓는다. 칠한 곳은 찬 만큼, 옅은 곳은 남은 만큼이다. */
export function PairBars({ groups, unit }: PairBarsProps) {
  const { active, on } = useActive<string>()
  const max = Math.max(...groups.flatMap(({ bars }) => bars.map(({ count }) => count)), 1)
  return (
    <ul>
      {groups.map(({ key, label, bars }) => (
        <li key={key} className="grid grid-cols-[3rem_1fr] items-center gap-x-3 border-rule py-3.5 not-first:border-t first:pt-0 last:pb-0">
          <span className="font-semibold">{label}</span>
          <ul className="grid gap-1">
            {bars.map(({ key: side, name, filled, count, look }) => {
              const id = `${key}-${side}`
              const left = count - filled
              return (
                <li key={side} className="grid grid-cols-[1fr_4.5rem] items-center gap-x-3">
                  <button
                    type="button"
                    aria-label={`${label} ${name} ${count}${unit} 가운데 ${filled}${unit} 예약`}
                    {...on(id)}
                    className="relative flex h-5 gap-0.5"
                    style={{ width: `${(count / max) * 100}%` }}
                  >
                    <span
                      className={`basis-0 rounded-l-[3px] transition-[flex-grow] duration-500 ${look} ${left === 0 ? 'rounded-r-[3px]' : ''}`}
                      style={{ flexGrow: filled }}
                    />
                    {left > 0 && (
                      <span className={`basis-0 rounded-r-[3px] opacity-20 ${look}`} style={{ flexGrow: left }} />
                    )}
                    {active === id && (
                      <Tip at={0} className="bottom-full mb-1.5">
                        {name} {label} {count}
                        {unit} 가운데 <strong>{filled}{unit}</strong> 예약
                      </Tip>
                    )}
                  </button>
                  <span className="text-right text-sm whitespace-nowrap">
                    {left > 0 ? (
                      <>
                        <strong className="text-base">{left}</strong>
                        {unit} 남음
                      </>
                    ) : (
                      <strong>매진</strong>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </li>
      ))}
    </ul>
  )
}

interface UnitsProps {
  rows: { key: string; label: string; filled: number; count: number }[]
}

/** 상 하나가 네모 하나. 몇 개뿐일 때는 비율보다 개수가 바로 보인다. */
export function Units({ rows }: UnitsProps) {
  return (
    <ul>
      {rows.map(({ key, label, filled, count }) => (
        <li key={key} className="flex items-center gap-4 border-rule py-3.5 not-first:border-t first:pt-0 last:pb-0">
          <span className="w-12 shrink-0 font-semibold">{label}</span>
          <span aria-hidden="true" className="flex flex-1 flex-wrap gap-1.5">
            {Array.from({ length: count }, (_, i) => (
              <span
                key={i}
                className={`h-7 w-5 rounded-[3px] transition-colors ${i < filled ? 'bg-tone' : 'ring-1 ring-black/25 ring-inset'}`}
              />
            ))}
          </span>
          <span className="shrink-0 text-right text-muted">
            {count === 0 ? (
              '내놓지 않음'
            ) : filled === count ? (
              <strong className="text-ink">매진</strong>
            ) : (
              <>
                <strong className="text-ink">{count - filled}개</strong> 남음
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}

interface MeterProps {
  value: number
  /** 닿으면 좋은 곳. 세로줄로 긋는다 */
  mark: number
  markLabel: string
}

/** 알맞은 만큼까지 얼마나 왔는지. 값을 바꾸면 바로 따라 움직인다. */
export function Meter({ value, mark, markLabel }: MeterProps) {
  const whole = Math.max(mark * 1.35, value, 1)
  const at = (mark / whole) * 100
  return (
    <div className="pb-6">
      <div className="relative h-5 rounded-[3px] bg-chalk-deep">
        <span
          aria-hidden="true"
          className="block h-full rounded-[3px] bg-tone transition-[width] duration-300"
          style={{ width: `${(value / whole) * 100}%` }}
        />
        <span aria-hidden="true" className="absolute -inset-y-1 border-l-2 border-ink" style={{ left: `${at}%` }} />
        <span
          className="absolute top-full mt-1.5 -translate-x-1/2 text-sm font-semibold whitespace-nowrap"
          style={{ left: `${Math.min(Math.max(at, 22), 78)}%` }}
        >
          {markLabel}
        </span>
      </div>
    </div>
  )
}

/** 골목의 가게를 줄 세우고 우리 가게만 칠한다. 다른 가게의 이름은 쓰지 않는다. */
export function RankColumns({ values, mine, average }: { values: number[]; mine: number; average: number }) {
  const { active, on } = useActive<number>()
  const sorted = values.toSorted((a, b) => b - a)
  const at = sorted.indexOf(mine)
  const rankOf = (value: number) => 1 + sorted.filter((other) => other > value).length
  return (
    <div className="pt-6 pb-8">
      <div className="relative h-48 border-b border-ink">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-ink"
          style={{ bottom: `${average}%` }}
        >
          <span className="absolute right-0 bottom-1 bg-white/85 pl-1.5 text-[0.8125rem] font-semibold">
            골목 평균 {average}%
          </span>
        </span>
        <ul className="flex h-full items-end gap-1 sm:gap-1.5">
          {sorted.map((value, i) => (
            <li key={i} className="relative h-full flex-1">
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 origin-bottom animate-grow-y rounded-t-[3px] transition-colors ${i === at ? 'bg-tone' : i === active ? 'bg-[#aab1bb]' : 'bg-[#dde1e6]'}`}
                style={{ height: `${Math.max(value, 3)}%` }}
              />
              {i === at && (
                <span
                  aria-hidden="true"
                  className={`absolute top-full mt-1.5 text-sm font-bold whitespace-nowrap text-tone ${i < sorted.length / 6 ? 'left-0' : i > (sorted.length * 5) / 6 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}
                >
                  우리 가게 {mine}%
                </span>
              )}
              <button
                type="button"
                aria-label={`${rankOf(value)}위 ${value}%${i === at ? ', 우리 가게' : ''}`}
                {...on(i)}
                className="absolute inset-0 w-full rounded"
              />
              {i === active && (
                <Tip at={i / Math.max(sorted.length - 1, 1)} className="bottom-full mb-1">
                  <strong>{value}%</strong> {rankOf(value)}위{i === at && ', 우리 가게'}
                </Tip>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
