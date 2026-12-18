import type { ReservationGuest } from '../api/types'

type TableState = 'open' | 'reserved' | 'seated'

interface Table {
  size: number
  state: TableState
  /** 상 위에 쓰는 말. 경기 날에는 손님의 번호다 */
  label: string
}

interface Props {
  seats: { size: number; count: number; reserved: number }[]
  /** 경기 날의 손님. 있으면 상마다 번호와 앉았는지까지 보인다 */
  guests?: ReservationGuest[]
}

/** 좌석 종류마다 앞에서부터 예약된 상을 채운다. */
function tablesOf({ seats, guests = [] }: Props): Table[] {
  return seats.flatMap(({ size, count, reserved }) => {
    const here = guests.filter(({ seat_size, status }) => seat_size === size && status !== 'no_show')
    return Array.from({ length: count }, (_, i): Table => {
      const guest = here.at(i)
      if (guest) {
        return { size, label: `${guest.number}번`, state: guest.status === 'reserved' ? 'reserved' : 'seated' }
      }
      return { size, label: `${size}인석`, state: guests.length === 0 && i < reserved ? 'reserved' : 'open' }
    })
  })
}

const LOOKS: Record<TableState, { name: string; table: string; chair: string }> = {
  seated: { name: '앉음', table: 'bg-accent text-white', chair: 'bg-accent' },
  reserved: {
    name: '예약됨',
    table: 'bg-accent-soft text-accent-deep ring-2 ring-accent ring-inset',
    chair: 'bg-accent/45',
  },
  open: { name: '빈자리', table: 'bg-white text-muted ring-1 ring-black/20 ring-inset', chair: 'bg-chalk-deep' },
}

/** 위에서 내려다본 가게. 상마다 예약됐는지, 앉았는지 색과 말로 보인다. */
export function FloorPlan(props: Props) {
  const tables = tablesOf(props)
  if (tables.length === 0) {
    return <p className="rounded-xl bg-ground px-4 py-10 text-center text-muted">아직 내놓은 자리가 없어요</p>
  }
  const states = (['seated', 'reserved', 'open'] as const).filter((state) =>
    tables.some((table) => table.state === state),
  )
  return (
    <div>
      <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-5 rounded-xl bg-ground px-4 py-6">
        {tables.map(({ size, state, label }, i) => (
          <li key={i} className="grid justify-items-center gap-1">
            <Chairs count={size / 2} look={LOOKS[state].chair} />
            <span
              className={`flex h-11 items-center justify-center rounded-lg text-sm font-semibold transition-colors ${LOOKS[state].table}`}
              style={{ width: `${1.75 + size * 0.75}rem` }}
            >
              {label}
              <span className="sr-only">
                {' '}
                {size}인석, {LOOKS[state].name}
              </span>
            </span>
            <Chairs count={size / 2} look={LOOKS[state].chair} />
          </li>
        ))}
      </ul>
      <ul aria-hidden="true" className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-soft">
        {states.map((state) => (
          <li key={state} className="flex items-center gap-1.5">
            <span className={`size-3.5 rounded ${LOOKS[state].table}`} />
            {LOOKS[state].name} {tables.filter((table) => table.state === state).length}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Chairs({ count, look }: { count: number; look: string }) {
  return (
    <span aria-hidden="true" className="flex gap-2.5">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`h-2 w-4 rounded-full transition-colors ${look}`} />
      ))}
    </span>
  )
}
