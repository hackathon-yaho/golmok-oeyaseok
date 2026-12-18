import { GameList } from '../components/GameList'
import { formatNumber } from '../lib/format'

export function FanPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">경기 목록</h1>
      <GameList>
        {(forecast) =>
          forecast.is_overflow ? (
            <p className="text-alert">
              표를 못 구하는 팬 <strong>{formatNumber(forecast.overflow)}명</strong> 예상
            </p>
          ) : (
            <p className="text-night/70">좌석에 여유가 있을 것으로 보입니다.</p>
          )
        }
      </GameList>
    </>
  )
}
