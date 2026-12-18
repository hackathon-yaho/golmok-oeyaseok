import { Link, useLocation } from 'react-router'
import { placeOf } from '../lib/tabs'

/** 화면 아래에 붙는 메뉴. 관리 화면은 PC 폭에서 왼쪽 메뉴(ConsoleFrame)가 대신한다. */
export function RoleNav() {
  const { pathname } = useLocation()
  const { tabs, current } = placeOf(pathname)
  if (tabs.length === 0) return null

  return (
    <nav aria-label="화면" className="safe-bottom border-t border-rule bg-white">
      <ul className="flex">
        {tabs.map(({ to, label, Icon }) => (
          <li key={to} className="flex-1">
            <Link
              to={to}
              aria-current={to === current ? 'page' : undefined}
              className="flex min-h-15 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-medium text-muted hover:text-ink focus-visible:-outline-offset-3 aria-[current=page]:font-bold aria-[current=page]:text-grass-dark"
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
