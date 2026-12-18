import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { router } from './router'

// `npm run dev:mock`으로 켰을 때만 가짜 서버를 쓴다. 배포본을 빌드할 때는 이 줄이 통째로 빠진다.
if (import.meta.env.MODE === 'mock') {
  const { installMockServer } = await import('./mocks/server')
  installMockServer()
}

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
