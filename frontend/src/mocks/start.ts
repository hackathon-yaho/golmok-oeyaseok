import type { QueryClient } from '@tanstack/react-query'
import type { DataRouter } from 'react-router'
import { isFramed } from '../lib/frame'
import { installMockServer } from './server'

declare global {
  interface Window {
    /** 데모 화면(DemoPage)이 안에 든 창의 화면을 옮길 때 부른다. */
    golmokGo?: (path: string) => Promise<void>
  }
}

/** `--mode mock`으로 켰을 때만 부른다. 나란히 놓인 창끼리 기록이 바뀌면 서로 다시 받는다. */
export function startMock(queryClient: QueryClient, router: DataRouter) {
  installMockServer({ onChange: () => void queryClient.invalidateQueries() })
  window.golmokGo = (path) => router.navigate(path)
  // 줄여서 보이는 창에 스크롤바까지 보이면 폰과 PC 화면처럼 보이지 않는다.
  if (isFramed) document.documentElement.style.scrollbarWidth = 'none'
}
