import { Link } from 'react-router'
import { useShops } from '../api/queries'
import type { Side } from '../api/types'
import { ChevronIcon } from '../components/icons'
import { Pending } from '../components/Notice'
import { Band, PageTitle, SectionTitle } from '../components/ui'

const SIDES: { side: Side; label: string }[] = [
  { side: 'home', label: '홈팀 구역' },
  { side: 'away', label: '원정팀 구역' },
]

/** S-07 가게 고르기 */
export function OwnerPage() {
  const shops = useShops()
  if (!shops.data) return <Pending {...shops} />

  return (
    <>
      <PageTitle>어느 가게 사장님인가요?</PageTitle>
      {SIDES.map(({ side, label }, i) => (
        <section key={side}>
          {i > 0 && <Band />}
          <SectionTitle>{label}</SectionTitle>
          <ul className="mt-1">
            {shops.data
              .filter((shop) => shop.side === side)
              .map((shop) => (
                <li key={shop.id} className="border-rule not-first:border-t">
                  <Link
                    to={`/owner/${shop.id}`}
                    className="-mx-6 flex min-h-17 items-center gap-3 px-6 py-3 transition-colors hover:bg-side"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{shop.name}</span>
                      <span className="block text-[0.9375rem] text-muted">{shop.category}</span>
                    </span>
                    <ChevronIcon className="-mr-1 size-5 shrink-0 text-faint" />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  )
}
