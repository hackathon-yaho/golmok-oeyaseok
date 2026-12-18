import { useCongestion } from '../api/queries'

const LEVELS = ['여유', '보통', '약간 붐빔', '붐빔']

/** 지금 골목과 구장이 얼마나 붐비는지. 경기 날 장면에서는 그날의 값을, 다른 때에는 실시간 도시데이터를 쓴다. */
function useNow() {
  const { data } = useCongestion()
  if (!data) return []
  return data.game_day.length > 0 ? data.game_day : data.live
}

function Dot() {
  return <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent motion-safe:animate-pulse" />
}

/** 오픈톡 목록에 두는 카드. 네 칸 가운데 몇 칸이 찼는지로 붐비는 정도를 보인다. 받지 못하면 이 칸만 없다. */
export function LiveCard() {
  const places = useNow()
  if (places.length === 0) return null
  return (
    <section className="card mt-3 px-5 py-4">
      <h2 className="flex items-center gap-2 font-bold">
        <Dot />
        실시간 골목
      </h2>
      <ul className="mt-2.5 grid gap-2.5">
        {places.map(({ place, level }) => (
          <li key={place} className="grid grid-cols-[1fr_5rem_4.5rem] items-center gap-3">
            <span className="truncate">{place}</span>
            <span aria-hidden="true" className="grid grid-cols-4 gap-1">
              {LEVELS.map((name, i) => (
                <span
                  key={name}
                  className={`h-2 rounded-full ${i <= LEVELS.indexOf(level) ? 'bg-accent' : 'bg-chalk-deep'}`}
                />
              ))}
            </span>
            <strong className="text-right">{level}</strong>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** 오픈톡 방의 맨 위에 붙는 한 줄 */
export function LiveStrip() {
  const places = useNow()
  if (places.length === 0) return null
  return (
    <p className="flex items-center gap-2 overflow-x-auto border-b border-rule bg-accent-soft px-5 py-1.5 text-sm whitespace-nowrap text-accent-deep [scrollbar-width:none]">
      <Dot />
      {places.map(({ place, level }) => (
        <span key={place} className="mr-2">
          {place} <strong>{level}</strong>
        </span>
      ))}
    </p>
  )
}
