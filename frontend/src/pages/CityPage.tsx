import { useState } from 'react'
import { Link } from 'react-router'
import { useReport, useReportGames } from '../api/queries'
import type { GameReport } from '../api/types'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { GamePicker, OccupancyBar, ReportSummary } from '../components/Report'
import { Empty, PageTitle, SectionTitle } from '../components/ui'
import { buttonClass } from '../lib/button'
import { formatNumber, formatWon } from '../lib/format'

/** S-12 경기별 리포트 */
export function CityPage() {
  const games = useReportGames()
  const [pickedId, setPickedId] = useState<string>()
  const gameId = pickedId ?? games.data?.at(0)?.id
  const report = useReport(gameId)
  if (!games.data) return <Pending {...games} />

  return (
    <>
      <PageTitle>경기별 리포트</PageTitle>
      <div className="grid grid-cols-1 gap-8 md:gap-10">
        {gameId === undefined ? (
          <Empty title="리포트는 경기 다음 날 나와요">
            <p>가게별 손님과 음식값을 볼 수 있어요.</p>
            <Link to="/city/flow" className={buttonClass('sub', 'mt-5')}>
              달별 골목 흐름 보기
            </Link>
          </Empty>
        ) : (
          <>
            <GamePicker games={games.data} value={gameId} onChange={setPickedId} />
            {report.data ? (
              <>
                <ReportSummary numbers={report.data.total} />
                <ShopTable shops={report.data.shops} />
              </>
            ) : (
              <Pending {...report} />
            )}
          </>
        )}
        <MailBox
          shopId={null}
          description="경기 다음 날 가게별 손님과 음식값을 묶어 보내 드려요."
        />
      </div>
    </>
  )
}

function ShopTable({ shops }: Pick<GameReport, 'shops'>) {
  const rows = shops.toSorted((a, b) => (b.occupancy ?? -1) - (a.occupancy ?? -1))
  return (
    <section>
      <SectionTitle>가게별 기록</SectionTitle>

      {/* 폰: 가게마다 세 줄 */}
      <div className="mt-1 md:hidden">
        <ul>
          {rows.map(({ shop, ...row }) => (
            <li key={shop.id} className="border-rule py-3.5 not-first:border-t">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">{shop.name}</p>
                <p className="font-bold tabular-nums">
                  {row.occupancy === null ? '내놓지 않음' : `${row.occupancy}%`}
                </p>
              </div>
              {row.occupancy !== null && (
                <div className="my-1.5">
                  <OccupancyBar value={row.occupancy} />
                </div>
              )}
              <p className="text-sm text-muted">
                {formatNumber(row.offered)}명 자리, 예약 {formatNumber(row.reserved)}명, 앉은 손님{' '}
                {formatNumber(row.seated)}명
              </p>
              <p className="text-sm text-muted">
                결제 {formatNumber(row.payment_count)}건 {formatWon(row.payment_amount)}
              </p>
              {row.walk_in_assigned > 0 && (
                <p className="text-sm text-muted">
                  바로 온 손님 {formatNumber(row.walk_in_assigned)}명 안내,{' '}
                  {formatNumber(row.walk_in_seated)}명 앉음, {formatWon(row.walk_in_payment_amount)}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* PC: 표 */}
      <div className="mt-2 overflow-x-auto max-md:hidden">
        <table className="w-full text-right text-[0.9375rem] font-medium whitespace-nowrap [&_td]:px-2 [&_td]:py-3 xl:[&_td]:px-3 [&_th]:px-2 [&_th]:py-3 xl:[&_th]:px-3 [&_th]:font-medium [&_tr>:last-child]:pr-0">
          <thead className="text-[0.8125rem] text-muted">
            <tr>
              <th scope="col" rowSpan={2} className="pl-0! text-left align-bottom">
                가게
              </th>
              <th scope="colgroup" colSpan={6} className="text-center">
                예약하고 온 손님
              </th>
              <th scope="colgroup" colSpan={3} className="pl-8! text-center">
                경기 중에 바로 온 손님
              </th>
            </tr>
            <tr className="border-b border-ink">
              <th scope="col" className="text-left">
                자리가 찬 비율
              </th>
              <th scope="col">내놓은 자리</th>
              <th scope="col">예약</th>
              <th scope="col">앉은 손님</th>
              <th scope="col">결제</th>
              <th scope="col">음식값</th>
              <th scope="col" className="pl-8!">
                안내
              </th>
              <th scope="col">앉은 손님</th>
              <th scope="col">음식값</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ shop, ...row }) => (
              <tr key={shop.id} className="border-rule not-first:border-t hover:bg-side">
                <th scope="row" className="pl-0! text-left">
                  {shop.name}
                </th>
                <td>
                  {row.occupancy === null ? (
                    <span className="block text-left text-muted">내놓지 않음</span>
                  ) : (
                    <span className="flex items-center gap-3">
                      <span className="w-12 xl:w-28">
                        <OccupancyBar value={row.occupancy} />
                      </span>
                      <strong>{row.occupancy}%</strong>
                    </span>
                  )}
                </td>
                <td>{formatNumber(row.offered)}명</td>
                <td>{formatNumber(row.reserved)}명</td>
                <td>{formatNumber(row.seated)}명</td>
                <td>{formatNumber(row.payment_count)}건</td>
                <td>{formatWon(row.payment_amount)}</td>
                <td className="pl-8!">{formatNumber(row.walk_in_assigned)}명</td>
                <td>{formatNumber(row.walk_in_seated)}명</td>
                <td>{formatWon(row.walk_in_payment_amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
