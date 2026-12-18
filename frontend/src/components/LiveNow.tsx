import { useCongestion } from '../api/queries'

const LEVELS = ['여유', '보통', '약간 붐빔', '붐빔']
/** 붐빌수록 더운 색 */
const HEATS = ['bg-accent', 'bg-accent', 'bg-over', 'bg-alert']

/** 지금 골목과 구장이 얼마나 붐비는지. 경기 날 장면에서는 그날의 값을, 다른 때에는 실시간 도시데이터를 쓴다. */
function useNow() {
  const { data } = useCongestion()
  if (!data) return []
  return data.game_day.length > 0 ? data.game_day : data.live
}

function Dot() {
  return <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent motion-safe:animate-pulse" />
}

/** 네 칸 가운데 몇 칸이 찼는지 */
function Heat({ level }: { level: string }) {
  const at = LEVELS.indexOf(level)
  return (
    <span aria-hidden="true" className="grid w-20 grid-cols-4 gap-1">
      {LEVELS.map((name, i) => (
        <span key={name} className={`h-2 rounded-full ${i <= at ? HEATS[at] : 'bg-chalk-deep'}`} />
      ))}
    </span>
  )
}

/** 관리 화면에 두는 한 줄 */
export function LiveLine() {
  const places = useNow()
  if (places.length === 0) return null
  return (
    <section className="panel mt-3 flex flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3.5 lg:px-7">
      <h2 className="flex items-center gap-2 font-bold max-sm:w-full">
        <Dot />
        실시간 골목
      </h2>
      {places.map(({ place, level }) => (
        <p key={place} className="flex items-center gap-3 max-sm:w-full">
          <span className="text-soft max-sm:mr-auto">{place}</span>
          <Heat level={level} />
          <strong className="max-sm:w-16 max-sm:text-right">{level}</strong>
        </p>
      ))}
    </section>
  )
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
            <Heat level={level} />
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
