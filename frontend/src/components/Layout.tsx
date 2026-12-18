import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useDemo } from '../api/queries'
import { restartReplay } from '../lib/replay'
import { scrollToTop } from '../lib/scroll'
import { placeOf } from '../lib/tabs'
import { Pending } from './Notice'

/** 시연을 먼저 연 다음 화면을 그린다. 그 전에 다른 것을 부르면 서버가 방문자를 모른다. */
export function Layout() {
  const demo = useDemo()
  const { pathname } = useLocation()
  useEffect(() => {
    // 오픈톡은 맨 아래의 새 말부터 본다.
    if (!placeOf(pathname).roomId) scrollToTop()
  }, [pathname])
  const scene = demo.data?.scene
  useEffect(() => {
    if (scene && scene !== 'in_game') restartReplay()
  }, [scene])
  if (!demo.data) return <Pending {...demo} />

  return <Outlet />
}
