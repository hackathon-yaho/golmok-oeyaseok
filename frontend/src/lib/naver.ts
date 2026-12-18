/** 네이버 지도 v3 가운데 화면이 쓰는 것만 적는다. https://navermaps.github.io/maps.js.ncp/docs/ */

interface LatLng {
  readonly latLngBrand: never
}

interface LatLngBounds {
  extend: (position: LatLng) => void
  hasLatLng: (position: LatLng) => boolean
}

export interface NaverMapObject {
  fitBounds: (
    bounds: LatLngBounds,
    options?: { top: number; right: number; bottom: number; left: number; maxZoom?: number },
  ) => void
  getBounds: () => LatLngBounds
  getZoom: () => number
  panTo: (position: LatLng) => void
  destroy: () => void
}

interface Pov {
  pan: number
  tilt: number
  fov: number
}

export interface NaverPanorama {
  getProjection: () => { fromCoordToPov: (position: LatLng) => Pov | null }
  setPov: (pov: Pov) => void
  destroy: () => void
}

export interface NaverMaps {
  Map: new (
    element: HTMLElement,
    options: {
      center: LatLng
      zoom: number
      scaleControl?: boolean
      mapDataControl?: boolean
      scrollWheel?: boolean
      zoomControl?: boolean
      zoomControlOptions?: { position: number; style: number }
    },
  ) => NaverMapObject
  LatLng: new (lat: number, lng: number) => LatLng
  LatLngBounds: new (southWest: LatLng, northEast: LatLng) => LatLngBounds
  Point: new (x: number, y: number) => object
  Position: { TOP_RIGHT: number }
  ZoomControlStyle: { SMALL: number }
  Marker: new (options: {
    map: NaverMapObject
    position: LatLng
    title: string
    icon: { content: HTMLElement; anchor: object }
    zIndex?: number
  }) => { setMap: (map: NaverMapObject | null) => void }
  /** panorama 서브 모듈에 있다. 지도보다 조금 늦게 온다. */
  Panorama: new (
    element: HTMLElement,
    options: {
      position: LatLng
      pov: Pov
      flightSpot: boolean
      logoControl: boolean
      zoomControl: boolean
    },
  ) => NaverPanorama
  Event: { addListener: (target: object, name: string, listener: (value?: unknown) => void) => void }
  /** 서브 모듈까지 모두 받으면 부른다 */
  onJSContentLoaded?: () => void
}

declare global {
  interface Window {
    naver?: { maps: NaverMaps }
    /** 키나 등록한 주소가 맞지 않으면 지도가 부른다. 지도를 그린 뒤에 불릴 수도 있다. */
    navermap_authFailure?: () => void
  }
}

// 화면에 나가는 것은 Client ID뿐이다. Secret은 vite.config.ts의 envPrefix에 걸리지 않아 실리지 않는다.
const CLIENT_ID = (import.meta.env.VITE_NAVER_MAP_KEY_ID ?? import.meta.env.NAVER_MAP_CLIENT_ID) as
  | string
  | undefined

let loading: Promise<NaverMaps> | undefined
let submodules: Promise<NaverMaps> | undefined

/** 지도를 한 번만 받는다. 키가 없거나 받지 못하면 실패하고, 화면은 지도 칸만 비운다. */
export function loadNaverMaps(): Promise<NaverMaps> {
  loading ??= new Promise((resolve, reject) => {
    if (!CLIENT_ID) return reject(new Error('지도 키가 없다'))
    const script = document.createElement('script')
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(CLIENT_ID)}&submodules=panorama`
    // callback 주소값은 쓰지 않는다. 네이버 스크립트가 naver.maps를 붙이기 전에 불러 초기화가 멈춘다.
    script.onload = () => {
      const maps = window.naver?.maps
      if (!maps) return reject(new Error('지도를 받지 못했다'))
      submodules = new Promise((done) => {
        maps.onJSContentLoaded = () => done(maps)
      })
      resolve(maps)
    }
    script.onerror = () => reject(new Error('지도를 받지 못했다'))
    document.head.append(script)
  })
  return loading
}

/** 거리뷰까지 받는다. 지도를 먼저 그리고, 거리뷰는 가게를 열 때 기다린다. */
export async function loadPanorama(): Promise<NaverMaps> {
  const maps = await loadNaverMaps()
  return (await submodules) ?? maps
}
