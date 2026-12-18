import { prepareZXingModule, Scanner, type IScannerError, type IScannerHandle } from '@yudiel/react-qr-scanner'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { CameraIcon } from './icons'

// QR을 읽는 엔진을 바깥 CDN이 아니라 우리 서버에서 받는다. 바깥 서비스가 멈춰도 동작해야 한다.
prepareZXingModule({ overrides: { locateFile: () => readerWasmUrl } })

interface Props {
  onRead: (value: string) => void
  /** 카메라를 쓸 수 없는 까닭. 사장님이 무엇을 하면 되는지로 쓴다 */
  onError: (reason: string) => void
}

const REASONS: Record<string, string> = {
  'permission-denied': '주소창의 카메라 설정에서 허용한 뒤 다시 켜 주세요.',
  'no-camera': '이 기기에는 카메라가 없어요.',
  'in-use': '다른 창이나 앱이 카메라를 쓰고 있어요. 그 창을 닫고 다시 켜 주세요.',
  'insecure-context': 'https로 시작하는 주소에서만 카메라를 켤 수 있어요.',
}

/** 다시 켜거나 다른 카메라로 바꾸면 될 수 있는 오류 */
const RETRYABLE = new Set(['in-use', 'aborted', 'overconstrained', 'unknown'])

/** 방금 닫힌 창이 카메라를 놓기까지 기다리는 시간 */
const RELEASE_MS = 800

/** PC의 웹캠으로 폰 화면의 작은 QR을 읽으려면 선명해야 한다. 이만큼 안 되는 카메라도 되는 만큼으로 켠다. */
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1080 } }

/** 되던 카메라. 다음 손님을 읽을 때 이것부터 켠다. 정하지 않았으면 폰의 뒤쪽 카메라다. */
let working: string | undefined

async function listCameras(): Promise<string[]> {
  const devices = (await navigator.mediaDevices?.enumerateDevices?.().catch(() => [])) ?? []
  return devices.filter(({ kind, deviceId }) => kind === 'videoinput' && deviceId).map(({ deviceId }) => deviceId)
}

function onVisibility(notify: () => void) {
  document.addEventListener('visibilitychange', notify)
  return () => document.removeEventListener('visibilitychange', notify)
}

/**
 * 카메라로 QR을 읽는다. 놓인 칸을 가득 채운다. 무거워서 여는 화면에서만 따로 받는다(lazy).
 * 카메라 하나가 막혀 있으면 한 번 더 켜 보고, 그래도 안 되면 이 기기의 다른 카메라를 차례로 켠다.
 */
export default function QrReader({ onRead, onError }: Props) {
  // 다른 창을 보는 동안에는 카메라를 놓아, 그 창에서 쓸 수 있게 한다.
  const isHidden = useSyncExternalStore(onVisibility, () => document.hidden)
  const scanner = useRef<IScannerHandle>(null)
  const failed = useRef<string[]>([])
  const isHere = useRef(true)
  const [camera, setCamera] = useState({ id: working, turn: 0 })
  const [cameras, setCameras] = useState<string[]>([])
  const [isOn, setIsOn] = useState(false)

  useEffect(() => {
    isHere.current = true
    return () => {
      isHere.current = false
    }
  }, [])

  useEffect(() => {
    const video = scanner.current?.getVideoElement()
    const started = () => {
      failed.current = []
      setIsOn(true)
      void listCameras().then(setCameras)
    }
    video?.addEventListener('playing', started)
    return () => video?.removeEventListener('playing', started)
  }, [camera])

  /** 지금 켜진 영상. 라이브러리의 getStream은 다시 켠 뒤에 비어 있을 때가 있어 영상 칸에서 읽는다. */
  function tracks(): MediaStreamTrack[] {
    const stream = scanner.current?.getVideoElement()?.srcObject
    return stream instanceof MediaStream ? stream.getVideoTracks() : []
  }

  function turnOn(id: string | undefined) {
    working = id
    setIsOn(false)
    setCamera(({ turn }) => ({ id, turn: turn + 1 }))
  }

  async function recover({ kind }: IScannerError) {
    // 켜다 만 카메라를 놓지 않으면 우리가 다음 시도를 막는다.
    tracks().forEach((track) => track.stop())

    if (RETRYABLE.has(kind)) {
      const isFirst = failed.current.length === 0
      failed.current.push(camera.id ?? '')
      const next = isFirst ? camera.id : (await listCameras()).find((id) => !failed.current.includes(id))
      if (isFirst) await new Promise((resolve) => setTimeout(resolve, RELEASE_MS))
      if (!isHere.current) return
      if (isFirst || next) return turnOn(next)
    }
    working = undefined
    onError(REASONS[kind] ?? '카메라를 켜지 못했어요.')
  }

  function turnOnNext() {
    const now = tracks().at(0)?.getSettings().deviceId
    turnOn(cameras[(cameras.indexOf(now ?? '') + 1) % cameras.length])
  }

  return (
    <div className="relative h-full">
      <Scanner
        key={camera.turn}
        ref={scanner}
        formats={['qr_code']}
        constraints={{ ...SIZE, ...(camera.id ? { deviceId: { exact: camera.id } } : { facingMode: { ideal: 'environment' } }) }}
        paused={isHidden}
        retryDelay={250}
        startTimeoutMs={10_000}
        components={{ finder: false, torch: true }}
        styles={{
          container: { width: '100%', height: '100%', aspectRatio: 'auto' },
          video: {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            // PC의 웹캠은 거울처럼 보여야 폰을 가운데로 옮기기 쉽다. 읽는 그림은 뒤집지 않는다.
            transform: matchMedia('(pointer: coarse)').matches ? undefined : 'scaleX(-1)',
          },
        }}
        sound={false}
        onScan={(codes) => {
          if (codes.length > 0) onRead(codes[0].rawValue)
        }}
        onError={(error) => void recover(error)}
      />
      {!isOn && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center text-white/80">카메라를 켜는 중</p>
      )}
      {cameras.length > 1 && (
        <button
          type="button"
          onClick={turnOnNext}
          className="absolute top-4 right-4 z-10 flex min-h-11 items-center gap-1.5 rounded-full bg-black/55 px-4 text-sm font-semibold"
        >
          <CameraIcon className="size-4" />
          카메라 바꾸기
        </button>
      )}
    </div>
  )
}
