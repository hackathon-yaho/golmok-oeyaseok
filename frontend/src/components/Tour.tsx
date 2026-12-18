import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useFetchReservations, useMoveScene } from '../api/queries'
import { TOUR, TourContext, useTour } from '../lib/tour'
import { scrollToTop } from '../lib/scroll'
import { CloseIcon } from './icons'

const STORAGE_KEY = 'golmok-tour'

export function TourProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const moveScene = useMoveScene()
  const fetchReservations = useFetchReservations()
  const [index, setIndex] = useState<number | null>(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY)
    return saved !== null && TOUR[Number(saved)] ? Number(saved) : null
  })

  function keep(next: number | null) {
    setIndex(next)
    if (next === null) sessionStorage.removeItem(STORAGE_KEY)
    else sessionStorage.setItem(STORAGE_KEY, String(next))
  }

  /** 입장 확인은 방금 예약한 가게에서 한다. 취소하지 않은 예약이 없으면 가게부터 고른다. */
  async function checkInPath(fallback: string) {
    const mine = await fetchReservations().catch(() => null)
    const last = mine?.reservations.findLast(({ status }) => status !== 'canceled')
    return last ? `/owner/${last.shop.id}/today` : fallback
  }

  async function go(next: number) {
    const step = TOUR[next]
    try {
      await moveScene.mutateAsync(step.scene)
    } catch {
      return // 까닭은 moveScene.error에 남아 띠에 보인다.
    }
    const path = step.scene === 'entry' ? await checkInPath(step.path) : step.path
    keep(next)
    await navigate(path)
    scrollToTop()
  }

  return (
    <TourContext
      value={{
        index,
        isMoving: moveScene.isPending,
        error: moveScene.error,
        go,
        stop: () => keep(null),
      }}
    >
      {children}
    </TourContext>
  )
}

/** 따라 해 보는 동안 지금 할 일과 다음 단계를 아래 메뉴 바로 위에 보인다. */
export function TourBar() {
  const { index, isMoving, error, go, stop } = useTour()
  const navigate = useNavigate()
  if (index === null) return null

  const { role, short } = TOUR[index]
  const isLast = index === TOUR.length - 1
  return (
    <section
      aria-label="따라 해 보기"
      className="flex items-center gap-1 border-t border-rule bg-chalk py-1 pr-2 pl-6 text-sm"
    >
      <p className="min-w-0 flex-1 truncate" role={error ? 'alert' : undefined}>
        <strong className="mr-1.5 tabular-nums">
          {index + 1}/{TOUR.length} {role}
        </strong>
        {error?.message ?? short}
      </p>
      <button
        type="button"
        disabled={isMoving}
        onClick={() => {
          if (!isLast) return void go(index + 1)
          stop()
          void navigate('/')
        }}
        className="relative h-8 shrink-0 rounded-full bg-ink px-3.5 font-bold text-white after:absolute after:-inset-y-1.5 after:inset-x-0 disabled:bg-muted"
      >
        {isLast ? '마치기' : '다음 단계'}
      </button>
      <button
        type="button"
        aria-label="따라 해 보기 그만두기"
        onClick={stop}
        className="grid size-11 shrink-0 place-items-center"
      >
        <CloseIcon className="size-4" />
      </button>
    </section>
  )
}
