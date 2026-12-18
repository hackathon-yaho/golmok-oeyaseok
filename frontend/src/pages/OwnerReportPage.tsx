import { useState } from 'react'
import { useParams } from 'react-router'
import { useShopReports } from '../api/queries'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { GamePicker, ReportSummary } from '../components/Report'
import { Band, Empty, PageTitle } from '../components/ui'

/** S-11 내 가게 리포트 */
export function OwnerReportPage() {
  const { shopId = '' } = useParams()
  const reports = useShopReports(shopId)
  const [gameId, setGameId] = useState<string>()
  if (!reports.data) return <Pending {...reports} />

  const report = reports.data.find(({ game }) => game.id === gameId) ?? reports.data.at(0)

  return (
    <>
      <PageTitle>내 가게 리포트</PageTitle>
      {report ? (
        <>
          <GamePicker
            games={reports.data.map(({ game }) => game)}
            value={report.game.id}
            onChange={setGameId}
          />
          <div className="mt-6">
            <ReportSummary numbers={report.numbers} />
          </div>
        </>
      ) : (
        <Empty title="리포트는 경기 다음 날 나와요">여기서 손님과 음식값을 볼 수 있어요</Empty>
      )}
      <Band />
      <MailBox shopId={shopId} description="새 예보와 경기 다음 날 리포트를 보내 드려요." />
    </>
  )
}
