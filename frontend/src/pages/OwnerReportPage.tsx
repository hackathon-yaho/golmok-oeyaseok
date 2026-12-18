import { useState } from 'react'
import { useParams } from 'react-router'
import { useShopReports } from '../api/queries'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { GamePicker, ReportSummary } from '../components/Report'
import { PageTitle, Panel } from '../components/ui'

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
      <div className="grid grid-cols-1 gap-6">
        {report ? (
          <>
            <GamePicker
              games={reports.data.map(({ game }) => game)}
              value={report.game.id}
              onChange={setGameId}
            />
            <ReportSummary numbers={report.numbers} />
          </>
        ) : (
          <Panel className="px-5 py-9 md:py-12 text-center text-muted">
            아직 나온 리포트가 없습니다. 경기 다음 날부터 볼 수 있습니다.
          </Panel>
        )}
        <MailBox
          shopId={shopId}
          description="새 예보가 나올 때와 경기 다음 날 리포트가 나올 때 보냅니다."
        />
      </div>
    </>
  )
}
