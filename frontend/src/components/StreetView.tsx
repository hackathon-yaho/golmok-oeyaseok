import { useEffect, useRef, useState } from 'react'
import { loadPanorama, type NaverPanorama } from '../lib/naver'

interface Props {
  lat: number
  lng: number
}

/** 가게 앞 거리뷰. 그 자리에 거리뷰가 없거나 받지 못하면 이 칸만 없다. */
export function StreetView({ lat, lng }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    let isGone = false
    let panorama: NaverPanorama | undefined
    const fail = () => !isGone && setStatus('failed')

    loadPanorama()
      .then((maps) => {
        if (isGone || !box.current) return
        const position = new maps.LatLng(lat, lng)
        const created = new maps.Panorama(box.current, {
          position,
          pov: { pan: 0, tilt: 5, fov: 100 },
          flightSpot: false,
          logoControl: true,
          zoomControl: false,
        })
        panorama = created
        maps.Event.addListener(created, 'pano_status', (result) => result === 'ERROR' && fail())
        maps.Event.addListener(created, 'init', () => {
          if (isGone) return
          // 길이 아니라 가게 쪽을 바라보게 한다.
          const pov = created.getProjection().fromCoordToPov(position)
          if (pov) created.setPov(pov)
          setStatus('ready')
        })
      })
      .catch(fail)

    return () => {
      isGone = true
      try {
        panorama?.destroy()
      } catch {
        // 인증에 실패하면 네이버 스크립트가 스스로 걷어내 다시 지울 수 없다.
      }
    }
  }, [lat, lng])

  if (status === 'failed') return null
  return (
    <div className="relative mt-3 h-40 overflow-hidden rounded-xl bg-chalk">
      <div ref={box} aria-hidden="true" className="size-full" />
      {status === 'loading' && (
        <p className="absolute inset-0 grid place-items-center text-sm text-muted">거리뷰 불러오는 중</p>
      )}
    </div>
  )
}
