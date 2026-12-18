import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useFetchReservations, useMoveScene } from '../api/queries'
import { TOUR, TourContext, useTour } from '../lib/tour'
import { ArrowIcon, CloseIcon } from './icons'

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
    window.scrollTo(0, 0)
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

/** 따라 해 보는 동안 지금 할 일과 다음 단계를 보인다. 폰에서는 손이 닿는 아래쪽에 붙는다. */
export function TourBar() {
  const { index, isMoving, error, go, stop } = useTour()
  const navigate = useNavigate()
  if (index === null) return null

  const step = TOUR[index]
  const isLast = index === TOUR.length - 1
  return (
    <section
      aria-label="따라 해 보기"
      className="border-t border-ink/10 bg-line text-ink md:border-t-0"
    >
      <div className="mx-auto flex max-w-[84rem] items-center gap-2 py-1.5 pr-2 pl-4 md:px-6">
        <p className="min-w-0 flex-1 text-sm leading-snug">
          <strong className="block tabular-nums md:mr-2 md:inline">
            {index + 1}/{TOUR.length} {step.role}
          </strong>
          {error ? (
            <span role="alert">{error.message}</span>
          ) : (
            <>
              <span className="md:hidden">{step.short}</span>
              <span className="max-md:hidden">{step.title}</span>
            </>
          )}
        </p>
        <button
          type="button"
          disabled={isMoving}
          onClick={() => {
            if (!isLast) return void go(index + 1)
            stop()
            void navigate('/')
          }}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {isLast ? '마치기' : '다음 단계'}
          {!isLast && <ArrowIcon className="size-4" />}
        </button>
        <button
          type="button"
          aria-label="따라 해 보기 그만두기"
          onClick={stop}
          className="grid size-11 shrink-0 place-items-center rounded-lg"
        >
          <CloseIcon className="size-5" />
        </button>
      </div>
    </section>
  )
}
