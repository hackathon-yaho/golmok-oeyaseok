import { NavLink, useLocation } from 'react-router'
import { placeOf } from '../lib/tabs'

/**
 * 역할 안에서 화면을 옮기는 탭. 폰에서는 아래에, 넓은 화면에서는 시연 띠 밑에 붙는다.
 * 관리 화면은 PC 폭에서 왼쪽 메뉴(ConsoleFrame)가 대신한다.
 */
export function RoleNav() {
  const { pathname } = useLocation()
  const { tabs, isConsole } = placeOf(pathname)
  if (tabs.length === 0) return null

  return (
    <nav
      aria-label="화면"
      className={`safe-bottom border-t border-rule bg-white md:border-t-0 md:border-b ${isConsole ? 'lg:hidden' : ''}`}
    >
      <ul className={`mx-auto flex ${isConsole ? 'md:px-4' : 'max-w-lg'}`}>
        {tabs.map(({ to, label, Icon }) => (
          <li key={to} className={`flex-1 ${isConsole ? 'md:flex-none' : ''}`}>
            <NavLink
              to={to}
              end
              className="flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-[0.8125rem] font-medium text-muted hover:text-ink focus-visible:-outline-offset-3 aria-[current=page]:border-grass aria-[current=page]:font-bold aria-[current=page]:text-grass-dark md:min-h-12 md:flex-row md:gap-2 md:border-t-0 md:border-b-3 md:px-4 md:text-base"
            >
              <Icon className="size-6 md:size-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
