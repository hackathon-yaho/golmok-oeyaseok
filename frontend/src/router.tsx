import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppFrame } from './components/AppFrame'
import { ConsoleFrame } from './components/ConsoleFrame'
import { Layout } from './components/Layout'
import { Crashed, Notice } from './components/Notice'
import { CheerPage } from './pages/CheerPage'
import { CityPage } from './pages/CityPage'
import { CityShopsPage } from './pages/CityShopsPage'
import { FanPage } from './pages/FanPage'
import { FlowPage } from './pages/FlowPage'
import { HomePage } from './pages/HomePage'
import { OwnerHomePage } from './pages/OwnerHomePage'
import { OwnerLayout } from './pages/OwnerLayout'
import { OwnerPage } from './pages/OwnerPage'
import { OwnerReportPage } from './pages/OwnerReportPage'
import { OwnerScanPage } from './pages/OwnerScanPage'
import { OwnerSeatsPage } from './pages/OwnerSeatsPage'
import { OwnerTodayPage } from './pages/OwnerTodayPage'
import { PostPage } from './pages/PostPage'
import { PostsPage, WritePage } from './pages/PostsPage'
import { QrPage } from './pages/QrPage'
import { TalkPage } from './pages/TalkPage'
import { TalksPage } from './pages/TalksPage'

/** 팬의 폰과 사장님 PC를 나란히 보는 화면. 개발할 때만 있고 배포본에는 없다. */
const demoRoutes: RouteObject[] =
  !import.meta.env.PROD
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
    errorElement: <Crashed />,
    children: [
      {
        element: <AppFrame />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/fan', element: <FanPage /> },
          { path: '/community', element: <PostsPage /> },
          { path: '/community/write', element: <WritePage /> },
          { path: '/community/posts/:postId', element: <PostPage /> },
          { path: '/community/talk', element: <TalksPage /> },
          { path: '/community/talk/:roomId', element: <TalkPage /> },
          { path: '/community/cheer', element: <CheerPage /> },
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
              { index: true, element: <OwnerHomePage /> },
              { path: 'seats', element: <OwnerSeatsPage /> },
              { path: 'scan', element: <OwnerScanPage /> },
              { path: 'today', element: <OwnerTodayPage /> },
              { path: 'report', element: <OwnerReportPage /> },
            ],
          },
          { path: '/qr/:token', element: <QrPage /> },
          { path: '/city', element: <CityPage /> },
          { path: '/city/shops', element: <CityShopsPage /> },
          { path: '/city/flow', element: <FlowPage /> },
          { path: '*', element: <Notice>없는 화면이에요.</Notice> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
