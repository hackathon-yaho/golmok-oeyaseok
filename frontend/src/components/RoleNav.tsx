import { Link, useLocation } from 'react-router'
import { BOARDS, placeOf } from '../lib/tabs'

/** 팬 화면 아래에 붙는 메뉴 */
export function RoleNav() {
  const { pathname } = useLocation()
  const { tabs, current } = placeOf(pathname)

  return (
    <nav aria-label="화면" className="safe-bottom border-t border-rule bg-white">
      <ul className="flex">
        {tabs.map(({ to, label, Icon }) => (
          <li key={to} className="flex-1">
            <Link
              to={to}
              aria-current={to === current ? 'page' : undefined}
              className="flex min-h-15 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-medium text-muted hover:text-ink focus-visible:-outline-offset-3 aria-[current=page]:font-bold aria-[current=page]:text-accent"
            >
              <Icon className="size-6" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** 목록을 오갈 때 넘기는 표시. 이때만 옆에서 밀려 들어온다. */
export type Slide = 'from-left' | 'from-right'

/** 커뮤니티의 목록 셋. 폭을 고르게 나눈 단추로 보인다. */
export function CommunityTabs() {
  const { pathname } = useLocation()
  const here = BOARDS.findIndex(({ to }) => to === pathname)
  return (
    <nav aria-label="커뮤니티" className="border-b border-rule px-4 pb-2">
      <ul className="grid auto-cols-fr grid-flow-col rounded-lg bg-chalk p-0.5">
        {BOARDS.map(({ to, label }, i) => (
          <li key={to}>
            <Link
              to={to}
              state={(i > here ? 'from-right' : 'from-left') satisfies Slide}
              aria-current={i === here ? 'page' : undefined}
              className="flex min-h-9 items-center justify-center rounded-md text-[0.9375rem] font-medium text-muted hover:text-ink aria-[current=page]:bg-white aria-[current=page]:font-bold aria-[current=page]:text-ink aria-[current=page]:shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
