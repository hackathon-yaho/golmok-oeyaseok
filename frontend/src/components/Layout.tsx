import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useDemo } from '../api/queries'
import { scrollToTop } from '../lib/scroll'
import { Pending } from './Notice'
import { TourProvider } from './Tour'

/** 시연을 먼저 연 다음 화면을 그린다. 그 전에 다른 것을 부르면 서버가 방문자를 모른다. */
export function Layout() {
  const demo = useDemo()
  const { pathname } = useLocation()
  useEffect(scrollToTop, [pathname])
  if (!demo.data) return <Pending {...demo} />

  return (
    <TourProvider>
      <Outlet />
    </TourProvider>
  )
}
