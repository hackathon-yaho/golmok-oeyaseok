import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { chooseSource } from './api/ready'
import './index.css'
import { router } from './router'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

// 임시: 서버에 없는 것은 지어낸 자료로 움직인다. 게시글과 오픈톡까지 서버에 생기면 이 갈래를 지운다.
const source = import.meta.env.MODE === 'mock' ? 'sample' : await chooseSource()
if (source === 'sample') {
  const { startMock } = await import('./mocks/start')
  startMock(queryClient, router)
} else if (source.missing.length > 0) {
  const { installCommunity } = await import('./mocks/community')
  installCommunity(source)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
