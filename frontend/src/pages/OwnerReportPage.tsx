import { useState } from 'react'
import { useParams } from 'react-router'
import { useShopReports } from '../api/queries'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { GamePicker, ReportSummary } from '../components/Report'
import { Empty, PageTitle } from '../components/ui'

/** S-11 내 가게 리포트 */
export function OwnerReportPage() {
  const { shopId = '' } = useParams()
  const reports = useShopReports(shopId)
  const [gameId, setGameId] = useState<string>()
  if (!reports.data) return <Pending {...reports} />

  const report = reports.data.find(({ game }) => game.id === gameId) ?? reports.data.at(0)

  return (
    <>
      <PageTitle>리포트</PageTitle>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1.4fr_1fr] lg:gap-4">
        <section className="card p-5 lg:p-6">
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
        </section>
        <section className="card p-5 lg:p-6">
          <MailBox shopId={shopId} description="새 예보와 경기 다음 날 리포트를 보내 드려요." />
        </section>
      </div>
    </>
  )
}
