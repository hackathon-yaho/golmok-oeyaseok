import { GameList } from '../components/GameList'
import { formatNumber } from '../lib/format'

export function OwnerPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">넘침 예보</h1>
      <GameList>
        {(forecast) => (
          <>
            {forecast.sentence && <p className="mb-2">{forecast.sentence}</p>}
            <dl className="grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
              <dt className="text-night/70">예상 관중</dt>
              <dd className="text-right">{formatNumber(forecast.attendance)}명</dd>
              <dt className="text-night/70">넘치는 인원</dt>
              <dd className="text-right">{formatNumber(forecast.overflow)}명</dd>
              <dt className="text-night/70">골목 전체 권장 좌석</dt>
              <dd className="text-right font-semibold text-field">
                {formatNumber(forecast.recommended_seats)}석
              </dd>
            </dl>
          </>
        )}
      </GameList>
    </>
  )
}
