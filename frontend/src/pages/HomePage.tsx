import { Link } from 'react-router'
import { AlleyScene } from '../components/AlleyScene'
import { ArrowIcon } from '../components/icons'
import { Button, ErrorText, SectionTitle } from '../components/ui'
import { SCENES } from '../lib/scenes'
import { TOUR, useTour } from '../lib/tour'

const ROLES = [
  { to: '/fan', name: '팬', description: '가게를 골라 자리를 잡습니다' },
  { to: '/owner', name: '사장님', description: '예보를 보고 자리를 내놓습니다' },
  { to: '/city', name: '서울시', description: '경기별 리포트를 봅니다' },
]

/** S-01 첫 화면 */
export function HomePage() {
  const tour = useTour()

  return (
    <>
      <div className="on-fence bg-fence text-white">
        <AlleyScene className="block h-36 w-full sm:h-52 lg:h-64" />
        <div className="border-t-6 border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 md:flex-row md:items-center md:justify-between md:px-6 md:py-9">
            <div>
              <h1 className="font-sign text-[2.75rem] leading-none md:text-6xl">골목 외야석</h1>
              <p className="mt-2 text-[1.0625rem] text-white/85 md:text-lg">
                표를 못 구한 밤, 잠실새내 골목에서 함께 봅니다.
              </p>
            </div>
            <Button
              tone="accent"
              disabled={tour.isMoving}
              onClick={() => void tour.go(0)}
              className="min-h-13 text-[1.0625rem] md:px-7"
            >
              처음부터 따라 해 보기
              <ArrowIcon className="size-5" />
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-9 px-4 pt-7 pb-16 md:px-6 lg:grid-cols-[2fr_3fr] lg:gap-14 lg:pt-12">
        <nav aria-label="역할">
          <SectionTitle>역할 고르기</SectionTitle>
          <ul className="mt-3 grid grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-3">
            {ROLES.map(({ to, name, description }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="group flex h-full flex-col rounded-xl border border-rule bg-white p-3 transition-colors hover:border-grass sm:p-5 lg:flex-row lg:items-center lg:gap-5"
                >
                  <span className="font-sign text-2xl text-grass-dark lg:w-20 lg:text-3xl">
                    {name}
                  </span>
                  <span className="mt-1 flex-1 text-sm leading-snug text-muted sm:text-base lg:mt-0">
                    {description}
                  </span>
                  <ArrowIcon className="hidden size-5 text-muted transition-transform group-hover:translate-x-1 lg:block" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section>
          <SectionTitle>따라 해 보기</SectionTitle>
          <ol className="mt-3 overflow-hidden rounded-xl border border-rule bg-white">
            {TOUR.map(({ role, scene, title }, i) => (
              <li key={title} className="border-rule not-first:border-t">
                <button
                  type="button"
                  disabled={tour.isMoving}
                  onClick={() => void tour.go(i)}
                  className="group flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-fence-soft focus-visible:-outline-offset-3 disabled:opacity-60 sm:px-5"
                >
                  <span className="w-5 shrink-0 text-center font-sign text-3xl text-grass-dark">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-muted">
                      {SCENES.find(({ id }) => id === scene)?.label}, {role}
                    </span>
                    <span className="block leading-snug font-semibold">{title}</span>
                  </span>
                  <ArrowIcon className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
                </button>
              </li>
            ))}
          </ol>
          <ErrorText error={tour.error} />
        </section>
      </div>
    </>
  )
}
