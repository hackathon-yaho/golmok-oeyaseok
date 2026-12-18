import { Link } from 'react-router'
import { useShops } from '../api/queries'
import type { Side } from '../api/types'
import { SideFlag } from '../components/Matchup'
import { Pending } from '../components/Notice'
import { PageTitle } from '../components/ui'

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
      <div className="grid gap-8 md:grid-cols-2">
        {SIDES.map(({ side, label }) => (
          <section key={side}>
            <h2>
              <SideFlag side={side} className="text-lg">
                {label}
              </SideFlag>
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-3">
              {shops.data
                .filter((shop) => shop.side === side)
                .map((shop) => (
                  <li key={shop.id}>
                    <Link
                      to={`/owner/${shop.id}`}
                      className="flex h-full min-h-14 flex-col justify-center rounded-xl border border-rule bg-white px-4 py-2.5 transition-colors hover:border-grass"
                    >
                      <span className="text-lg leading-tight font-bold">{shop.name}</span>
                      <span className="text-sm text-muted">{shop.category}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
