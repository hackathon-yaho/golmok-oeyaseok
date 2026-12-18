import { createBrowserRouter, type RouteObject } from 'react-router'
import { ConsoleFrame, FanFrame, Layout } from './components/Layout'
import { Notice } from './components/Notice'
import { CityPage } from './pages/CityPage'
import { FanPage } from './pages/FanPage'
import { FlowPage } from './pages/FlowPage'
import { HomePage } from './pages/HomePage'
import { OwnerForecastPage } from './pages/OwnerForecastPage'
import { OwnerLayout } from './pages/OwnerLayout'
import { OwnerPage } from './pages/OwnerPage'
import { OwnerReportPage } from './pages/OwnerReportPage'
import { OwnerSeatsPage } from './pages/OwnerSeatsPage'
import { OwnerTodayPage } from './pages/OwnerTodayPage'
import { ReservationsPage } from './pages/ReservationsPage'
import { ShopsPage } from './pages/ShopsPage'
import { WalkInPage } from './pages/WalkInPage'

/** 팬의 폰과 사장님 PC를 나란히 보는 화면. 임시 자료로 켰을 때만 있고 배포본에는 없다. */
const demoRoutes: RouteObject[] =
  import.meta.env.MODE === 'mock'
    ? [
        {
          path: '/demo',
          lazy: async () => ({ Component: (await import('./mocks/DemoPage')).DemoPage }),
          hydrateFallbackElement: <Notice>불러오는 중</Notice>,
        },
      ]
    : []

export const routes: RouteObject[] = [
  ...demoRoutes,
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      {
        element: <FanFrame />,
        children: [
          { path: '/fan', element: <FanPage /> },
          { path: '/fan/games/:gameId', element: <ShopsPage /> },
          { path: '/fan/reservations', element: <ReservationsPage /> },
          { path: '/fan/walk-in', element: <WalkInPage /> },
        ],
      },
      {
        element: <ConsoleFrame />,
        children: [
          { path: '/owner', element: <OwnerPage /> },
          {
            path: '/owner/:shopId',
            element: <OwnerLayout />,
            children: [
              { index: true, element: <OwnerForecastPage /> },
              { path: 'seats', element: <OwnerSeatsPage /> },
              { path: 'today', element: <OwnerTodayPage /> },
              { path: 'report', element: <OwnerReportPage /> },
            ],
          },
          { path: '/city', element: <CityPage /> },
          { path: '/city/flow', element: <FlowPage /> },
          {
            path: '/check',
            lazy: async () => ({ Component: (await import('./pages/CheckPage')).CheckPage }),
            hydrateFallbackElement: <Notice>불러오는 중</Notice>,
          },
          { path: '*', element: <Notice>없는 화면입니다.</Notice> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
