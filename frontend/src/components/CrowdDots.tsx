import type { Forecast } from '../api/types'

const PEOPLE_PER_DOT = 100
const ROWS = 6
const PITCH = 10

interface Props {
  forecast: Pick<Forecast, 'attendance' | 'overflow'>
  onFence?: boolean
}

/** 점 하나가 100명이다. 경기장에 들어가는 사람은 홈런 라인 안쪽, 넘치는 사람은 바깥쪽에 찍는다. */
export function CrowdDots({ forecast, onFence = false }: Props) {
  const inside = Math.round((forecast.attendance - forecast.overflow) / PEOPLE_PER_DOT)
  const outside = Math.round(forecast.overflow / PEOPLE_PER_DOT)
  const insideColumns = Math.ceil(inside / ROWS)
  const columns = insideColumns + Math.ceil(outside / ROWS)
  const lineX = insideColumns * PITCH + 3
  const width = columns * PITCH + 6
  const height = ROWS * PITCH

  const dots = (count: number, offset: number) =>
    Array.from({ length: count }, (_, i) => (
      <circle
        key={i}
        cx={offset + Math.floor(i / ROWS) * PITCH + PITCH / 2}
        cy={(i % ROWS) * PITCH + PITCH / 2}
        r="3.1"
      />
    ))

  return (
    <svg viewBox={`0 -4 ${width} ${height + 8}`} aria-hidden="true" className="block w-full">
      <g className={onFence ? 'fill-white/30' : 'fill-fence/30'}>{dots(inside, 0)}</g>
      <path
        d={`M${lineX} -4v${height + 8}`}
        className={onFence ? 'stroke-white' : 'stroke-ink'}
        strokeWidth="1.6"
      />
      <g className={onFence ? 'fill-line' : 'fill-stitch'}>
        {dots(outside, insideColumns * PITCH + 6)}
      </g>
    </svg>
  )
}
