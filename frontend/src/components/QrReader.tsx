import { prepareZXingModule, Scanner } from '@yudiel/react-qr-scanner'
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

// QR을 읽는 엔진을 바깥 CDN이 아니라 우리 서버에서 받는다. 바깥 서비스가 멈춰도 동작해야 한다.
prepareZXingModule({ overrides: { locateFile: () => readerWasmUrl } })

interface Props {
  onRead: (value: string) => void
  onError: () => void
}

/** 카메라로 QR을 읽는다. 무거워서 여는 화면에서만 따로 받는다(lazy). */
export default function QrReader({ onRead, onError }: Props) {
  return (
    <Scanner
      formats={['qr_code']}
      constraints={{ facingMode: { ideal: 'environment' } }}
      sound={false}
      onScan={(codes) => {
        if (codes.length > 0) onRead(codes[0].rawValue)
      }}
      onError={onError}
    />
  )
}
