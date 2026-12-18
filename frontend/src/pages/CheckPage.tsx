import { prepareZXingModule, Scanner } from '@yudiel/react-qr-scanner'
import { QRCodeSVG } from 'qrcode.react'
import { useState, type ReactNode } from 'react'
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { useHealth } from '../api/queries'

// QR을 읽는 엔진을 바깥 CDN이 아니라 우리 서버에서 받는다. 바깥 서비스가 멈춰도 동작해야 한다.
prepareZXingModule({ overrides: { locateFile: () => readerWasmUrl } })

const CHECK_CODE = 'GOLMOK-CHECK'

/** 개발할 때 쓰는 점검 화면. 어디에서도 연결하지 않으며, 제출하기 전에 지운다. */
export function CheckPage() {
  const health = useHealth()

  return (
    <>
      <h1 className="text-2xl font-bold">점검</h1>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Section title="서버와 자료">
          {health.error && <p className="text-alert">{health.error.message}</p>}
          {health.data && (
            <ul className="space-y-1">
              <li>데이터베이스: {health.data.database ? '연결됨' : '실패'}</li>
              <li>경기 자료: {health.data.data_source === 'sample' ? '샘플' : '실제'}</li>
              <li>경기 수: {health.data.game_count}</li>
            </ul>
          )}
        </Section>
        <Section title="QR 표시">
          <QRCodeSVG value={CHECK_CODE} size={160} marginSize={2} title="점검용 QR" />
        </Section>
        <Section title="QR 읽기">
          <QrReader />
        </Section>
      </div>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-night/10 bg-white p-4">
      <h2 className="mb-2 font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function QrReader() {
  const [isOpen, setIsOpen] = useState(false)
  const [result, setResult] = useState<string>()
  const [hasError, setHasError] = useState(false)

  if (isOpen) {
    return (
      <Scanner
        formats={['qr_code']}
        onScan={(codes) => {
          if (codes.length === 0) return
          setResult(codes[0].rawValue)
          setIsOpen(false)
        }}
        onError={() => {
          setHasError(true)
          setIsOpen(false)
        }}
      />
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setHasError(false)
          setIsOpen(true)
        }}
        className="rounded-md bg-field px-4 py-2 text-white"
      >
        카메라 열기
      </button>
      {hasError && <p className="mt-2 text-alert">카메라를 쓸 수 없습니다.</p>}
      {result && (
        <p className="mt-2">
          읽은 값: {result} ({result === CHECK_CODE ? '일치' : '다른 QR'})
        </p>
      )}
    </>
  )
}
