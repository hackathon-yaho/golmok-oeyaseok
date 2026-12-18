import { prepareZXingModule, Scanner } from '@yudiel/react-qr-scanner'
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

// QR을 읽는 엔진을 바깥 CDN이 아니라 우리 서버에서 받는다. 바깥 서비스가 멈춰도 동작해야 한다.
prepareZXingModule({ overrides: { locateFile: () => readerWasmUrl } })

interface Props {
  onRead: (value: string) => void
  /** 카메라를 쓸 수 없는 까닭. 사장님이 무엇을 하면 되는지로 쓴다 */
  onError: (reason: string) => void
}

const REASONS: Record<string, string> = {
  'permission-denied': '주소창의 카메라 설정에서 허용한 뒤 다시 켜 주세요.',
  'no-camera': '이 기기에는 카메라가 없어요. 예약 코드를 넣어 주세요.',
  'in-use': '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 켜 주세요.',
  'insecure-context': 'https로 시작하는 주소에서만 카메라를 켤 수 있어요.',
}

/** 카메라로 QR을 읽는다. 놓인 칸을 가득 채운다. 무거워서 여는 화면에서만 따로 받는다(lazy). */
export default function QrReader({ onRead, onError }: Props) {
  return (
    <Scanner
      formats={['qr_code']}
      // 폰에서는 뒤쪽 카메라부터 켠다.
      constraints={{ facingMode: { ideal: 'environment' } }}
      components={{ finder: false, torch: true }}
      styles={{
        container: { width: '100%', height: '100%', aspectRatio: 'auto' },
        video: { width: '100%', height: '100%', objectFit: 'cover' },
      }}
      sound={false}
      onScan={(codes) => {
        if (codes.length > 0) onRead(codes[0].rawValue)
      }}
      onError={({ kind }) => onError(REASONS[kind] ?? '예약 코드를 넣어 확인할 수 있어요.')}
    />
  )
}
