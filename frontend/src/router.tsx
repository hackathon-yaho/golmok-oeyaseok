import { createBrowserRouter } from 'react-router'
import { Layout } from './components/Layout'
import { Notice } from './components/Notice'
import { CityPage } from './pages/CityPage'
import { FanPage } from './pages/FanPage'
import { HomePage } from './pages/HomePage'
import { OwnerPage } from './pages/OwnerPage'

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/fan', element: <FanPage /> },
      { path: '/owner', element: <OwnerPage /> },
      { path: '/city', element: <CityPage /> },
      {
        path: '/check',
        lazy: async () => ({ Component: (await import('./pages/CheckPage')).CheckPage }),
        hydrateFallbackElement: <Notice>불러오는 중</Notice>,
      },
      { path: '*', element: <Notice>없는 화면입니다.</Notice> },
    ],
  },
])
