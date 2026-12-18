import type { SeatCount } from '../api/types'

/** 상 그림. 한 덩어리가 상 하나다. 예약된 상은 채우고 빈 상은 테두리만 그린다. 수는 늘 옆에 글로 쓴다. */
export function Floor({ seats }: { seats: (SeatCount & { reserved: number })[] }) {
  return (
    <div aria-hidden="true" className="flex min-h-11 flex-wrap gap-3.5">
      {seats.flatMap(({ size, count, reserved }) =>
        Array.from({ length: count }, (_, table) => (
          <span key={`${size}-${table}`} className="grid grid-flow-col grid-rows-2 gap-1">
            {Array.from({ length: size }, (_, seat) => (
              <span
                key={seat}
                className={`size-5 rounded-md ${table < reserved ? 'bg-ink' : 'shadow-[inset_0_0_0_1.5px_var(--color-faint)]'}`}
              />
            ))}
          </span>
        )),
      )}
    </div>
  )
}
