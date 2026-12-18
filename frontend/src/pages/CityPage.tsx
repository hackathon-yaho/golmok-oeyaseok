import { useState } from 'react'
import { Link } from 'react-router'
import { useReport, useReportGames } from '../api/queries'
import type { GameReport } from '../api/types'
import { ArrowIcon } from '../components/icons'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { GamePicker, OccupancyBar, ReportSummary } from '../components/Report'
import { PageTitle, Panel, SectionTitle } from '../components/ui'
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
      <div className="grid grid-cols-1 gap-6 md:gap-8">
        {gameId === undefined ? (
          <Panel className="px-5 py-9 md:py-12 text-center">
            <p className="text-muted">아직 나온 리포트가 없습니다. 경기 다음 날부터 볼 수 있습니다.</p>
            <Link to="/city/flow" className={buttonClass('outline', 'mt-4')}>
              달별 골목 흐름 보기
              <ArrowIcon className="size-5" />
            </Link>
          </Panel>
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
          description="경기 다음 날 가게별 착석과 결제를 묶은 리포트를 보냅니다."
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
      <Panel className="mt-3 md:hidden">
        <ul>
          {rows.map(({ shop, ...row }) => (
            <li key={shop.id} className="border-rule px-4 py-3.5 not-first:border-t">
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
                {formatNumber(row.offered)}명 자리, 예약 {formatNumber(row.reserved)}명, 착석{' '}
                {formatNumber(row.seated)}명
              </p>
              <p className="text-sm text-muted">
                결제 {formatNumber(row.payment_count)}건 {formatWon(row.payment_amount)}
              </p>
              {row.walk_in_assigned > 0 && (
                <p className="text-sm text-muted">
                  바로 앉을 자리 {formatNumber(row.walk_in_assigned)}명 배정,{' '}
                  {formatNumber(row.walk_in_seated)}명 착석, {formatWon(row.walk_in_payment_amount)}
                </p>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      {/* PC: 표 */}
      <Panel className="mt-3 overflow-x-auto max-md:hidden">
        <table className="w-full text-right text-[0.9375rem] whitespace-nowrap tabular-nums [&_td]:px-2 [&_td]:py-2.5 xl:[&_td]:px-3 [&_th]:px-2 [&_th]:py-2.5 xl:[&_th]:px-3 [&_th]:font-semibold [&_tr>:first-child]:pl-5 [&_tr>:last-child]:pr-5">
          <thead className="text-sm text-muted">
            <tr>
              <th scope="col" rowSpan={2} className="text-left align-bottom">
                가게
              </th>
              <th scope="colgroup" colSpan={6} className="text-center">
                외야석
              </th>
              <th scope="colgroup" colSpan={3} className="border-l border-rule text-center">
                바로 앉을 자리
              </th>
            </tr>
            <tr className="border-b border-rule">
              <th scope="col" className="text-left">
                착석률
              </th>
              <th scope="col">내놓은 자리</th>
              <th scope="col">예약</th>
              <th scope="col">착석</th>
              <th scope="col">결제</th>
              <th scope="col">결제액</th>
              <th scope="col" className="border-l border-rule">
                배정
              </th>
              <th scope="col">착석</th>
              <th scope="col">결제액</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ shop, ...row }) => (
              <tr key={shop.id} className="border-rule not-first:border-t hover:bg-chalk">
                <th scope="row" className="text-left">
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
                <td className="border-l border-rule">{formatNumber(row.walk_in_assigned)}명</td>
                <td>{formatNumber(row.walk_in_seated)}명</td>
                <td>{formatWon(row.walk_in_payment_amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </section>
  )
}
