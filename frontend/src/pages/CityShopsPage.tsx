import { useDemo, useReport, useReportGames, useShopBoard } from '../api/queries'
import type { GameReport, GameRef, ReservableShop } from '../api/types'
import { GameTitle } from '../components/GameTitle'
import { MailBox } from '../components/MailBox'
import { Pending } from '../components/Notice'
import { OccupancyBar } from '../components/Report'
import { formatNumber, formatWon } from '../lib/format'
import { fillOf, openCount, registeredShops } from '../lib/seats'

/** 가게별 기록. 경기가 끝나기 전에는 예매를, 다음 날부터는 다녀간 손님과 음식값을 표로 보인다. */
export function CityShopsPage() {
  const { data: demo } = useDemo()
  const board = useShopBoard(demo?.replay_game.id ?? '')
  const { data: reportGames } = useReportGames()
  const { data: report } = useReport(reportGames?.at(0)?.id)
  if (!board.data) return <Pending {...board} />

  const { game, shops } = board.data
  return (
    <>
      <GameTitle title="가게별 기록" game={game} />
      <section className="card p-5 lg:p-6">
        <ShopTable {...(report ? visited(report) : booked(registeredShops(shops), game))} />
      </section>
      <section className="card mt-3 p-5 lg:mt-4 lg:p-6">
        <MailBox shopId={null} description="경기 다음 날 가게별 손님과 음식값을 묶어 보내 드려요." />
      </section>
    </>
  )
}

interface TableProps {
  rateName: string
  /** 비율 뒤에 오는 칸의 이름 */
  heads: string[]
  rows: { id: string; name: string; rate: number | null; cells: string[] }[]
}

function booked(shops: ReservableShop[], game: GameRef): TableProps {
  return {
    rateName: '예매율',
    heads: ['응원 구역', '내놓은 자리', '예약된 자리', '남은 좌석'],
    rows: shops.map((shop) => {
      const { offered, reserved, rate } = fillOf([shop])
      const open = openCount(shop)
      return {
        id: shop.id,
        name: shop.name,
        rate,
        cells: [game[shop.side], `${formatNumber(offered)}자리`, `${formatNumber(reserved)}자리`, open > 0 ? `${open}개` : '매진'],
      }
    }),
  }
}

function visited({ shops }: GameReport): TableProps {
  return {
    rateName: '자리가 찬 비율',
    heads: ['내놓은 자리', '예약', '앉은 손님', '결제', '음식값'],
    rows: shops.map(({ shop, ...row }) => ({
      id: shop.id,
      name: shop.name,
      rate: row.occupancy,
      cells: [
        `${formatNumber(row.offered)}자리`,
        `${formatNumber(row.reserved)}명`,
        `${formatNumber(row.seated)}명`,
        `${formatNumber(row.payment_count)}건`,
        formatWon(row.payment_amount),
      ],
    })),
  }
}

function ShopTable({ rateName, heads, rows }: TableProps) {
  const sorted = rows.toSorted((a, b) => (b.rate ?? -1) - (a.rate ?? -1))
  return (
    <>
      {/* 폰: 가게마다 세 줄 */}
      <ul className="-my-3.5 md:hidden">
        {sorted.map(({ id, name, rate, cells }) => (
          <li key={id} className="border-rule py-3.5 not-first:border-t">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 truncate font-semibold">{name}</p>
              <p className="shrink-0 font-bold">{rate === null ? '내놓지 않음' : `${rate}%`}</p>
            </div>
            {rate !== null && (
              <div className="my-1.5">
                <OccupancyBar value={rate} />
              </div>
            )}
            <p className="text-sm text-muted">{cells.map((cell, i) => `${heads[i]} ${cell}`).join(', ')}</p>
          </li>
        ))}
      </ul>

      {/* PC: 표 */}
      <div className="overflow-x-auto max-md:hidden">
        <table className="w-full text-right text-[0.9375rem] font-medium whitespace-nowrap [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-3 [&_th]:font-medium [&_tr>:first-child]:pl-0 [&_tr>:last-child]:pr-0">
          <thead className="text-sm text-muted">
            <tr className="border-b border-ink">
              <th scope="col" className="text-left">
                가게
              </th>
              <th scope="col" className="text-left">
                {rateName}
              </th>
              {heads.map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ id, name, rate, cells }) => (
              <tr key={id} className="border-rule not-first:border-t hover:bg-side">
                <th scope="row" className="max-w-56 truncate text-left font-semibold!">
                  {name}
                </th>
                <td>
                  {rate === null ? (
                    <span className="block text-left text-muted">내놓지 않음</span>
                  ) : (
                    <span className="flex items-center gap-3">
                      <span className="w-16 xl:w-32">
                        <OccupancyBar value={rate} />
                      </span>
                      <strong>{rate}%</strong>
                    </span>
                  )}
                </td>
                {cells.map((cell, i) => (
                  <td key={heads[i]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
