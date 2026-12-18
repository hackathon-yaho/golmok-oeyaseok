import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { useCheckIn } from '../api/queries'
import { CheckedIn, CodeEntry, ShopFloor } from '../components/CheckIn'
import { Notice } from '../components/Notice'
import { Panel } from '../components/Panel'
import { Button, PageTitle } from '../components/ui'
import { buttonClass } from '../lib/button'
import { qrUrl, readQr, type Qr } from '../lib/qr'

const QrReader = lazy(() => import('../components/QrReader'))

type Step = { name: 'reading' } | { name: 'blocked' } | { name: 'unknown' } | { name: 'elsewhere'; qr: Qr } | { name: 'sent' }

/** S-10 QR 입장. 들어오면 카메라가 켜지고, 손님의 QR을 읽으면 그 자리가 찬다. */
export function OwnerScanPage() {
  const { shopId = '' } = useParams()
  const checkIn = useCheckIn(shopId)
  const [step, setStep] = useState<Step>({ name: 'reading' })

  function read(text: string) {
    const qr = readQr(text)
    if (!qr) return setStep({ name: 'unknown' })
    if (qr.shopId !== shopId) return setStep({ name: 'elsewhere', qr })
    setStep({ name: 'sent' })
    checkIn.mutate({ code: qr.value })
  }

  const again = (
    <Button onClick={() => setStep({ name: 'reading' })} className="mt-4 w-full">
      {step.name === 'blocked' ? '카메라 다시 켜기' : checkIn.data ? '다음 손님 읽기' : '다시 읽기'}
    </Button>
  )

  return (
    <>
      <PageTitle>QR 입장</PageTitle>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 lg:gap-4">
        <Panel title="손님의 QR을 비춰 주세요">
          {step.name === 'reading' && (
            <div className="mx-auto aspect-square max-w-md overflow-hidden rounded-2xl bg-ink text-white">
              <Suspense fallback={<Notice>카메라를 켜는 중</Notice>}>
                <QrReader onRead={read} onError={() => setStep({ name: 'blocked' })} />
              </Suspense>
            </div>
          )}
          {step.name === 'blocked' && (
            <Message title="카메라를 쓸 수 없어요">
              브라우저에서 카메라를 허락하거나, 아래에 예약 코드를 넣어 주세요.
            </Message>
          )}
          {step.name === 'unknown' && <Message title="골목 외야석의 QR이 아니에요">손님의 티켓을 다시 확인해 주세요.</Message>}
          {step.name === 'elsewhere' && (
            <>
              <Message title="다른 가게의 예약이에요">손님이 예약한 가게에서 확인할 수 있어요.</Message>
              <Link to={new URL(qrUrl(step.qr)).pathname} className={buttonClass('sub', 'mt-4 w-full')}>
                그 가게로 열기
              </Link>
            </>
          )}
          {step.name === 'sent' &&
            (checkIn.data ? (
              <CheckedIn guest={checkIn.data} />
            ) : checkIn.error ? (
              <Message title={checkIn.error.message} />
            ) : (
              <Notice>확인하는 중</Notice>
            ))}
          {step.name !== 'reading' && !checkIn.isPending && again}
          <div className="mt-5 border-t border-rule pt-5">
            <CodeEntry shopId={shopId} />
          </div>
        </Panel>
        <Panel title="지금 자리">
          <ShopFloor shopId={shopId} />
        </Panel>
      </div>
    </>
  )
}

function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div role="alert" className="rounded-2xl bg-chalk px-5 py-8 text-center">
      <p className="text-lg font-bold">{title}</p>
      {children && <p className="mt-1 text-[0.9375rem] text-soft">{children}</p>}
    </div>
  )
}
