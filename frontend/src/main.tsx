import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { hasEveryApi } from './api/ready'
import './index.css'
import { router } from './router'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

// 임시: 서버에 API가 다 생기기 전에는 지어낸 자료로 움직인다. backend가 끝나면 이 갈래를 지운다.
if (import.meta.env.MODE === 'mock' || !(await hasEveryApi())) {
  const { startMock } = await import('./mocks/start')
  startMock(queryClient, router)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
