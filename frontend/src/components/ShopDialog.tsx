import type { ReactNode } from 'react'
import type { Shop } from '../api/types'
import { Dialog } from './Dialog'
import { StreetView } from './StreetView'

interface Props {
  shop: Shop
  onClose: () => void
  children: ReactNode
}

/**
 * 가게 하나를 자세히. 가게 앞 거리뷰와 주소를 보이고, 아래에 예약이나 응원팀을 넣는다.
 * 가게 사진과 리뷰를 주는 공개 API가 없어, 네이버 지도의 그 가게로 가는 길을 둔다.
 */
export function ShopDialog({ shop, onClose, children }: Props) {
  const search = `https://map.naver.com/p/search/${encodeURIComponent(`잠실새내 ${shop.name}`)}`
  return (
    <Dialog title={shop.name} onClose={onClose}>
      <p className="-mt-1 text-[0.9375rem] text-muted">
        {shop.category}, {shop.address}
      </p>
      <StreetView lat={shop.lat} lng={shop.lng} />
      <a
        href={search}
        target="_blank"
        rel="noreferrer"
        className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-rule text-[0.9375rem] font-semibold text-soft hover:bg-chalk"
      >
        네이버 지도에서 사진, 리뷰 보기
      </a>
      {children}
    </Dialog>
  )
}
