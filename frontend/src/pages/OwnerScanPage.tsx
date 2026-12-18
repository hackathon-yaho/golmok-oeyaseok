import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { useCheckIn, useShops } from '../api/queries'
import { CheckedIn, CodeEntry, ShopFloor } from '../components/CheckIn'
import { Notice } from '../components/Notice'
import { Button, PageTitle } from '../components/ui'
import { buttonClass } from '../lib/button'
import { qrUrl, readQr, type Qr } from '../lib/qr'

const QrReader = lazy(() => import('../components/QrReader'))

type Step =
  | { name: 'reading' }
  | { name: 'blocked'; reason: string }
  /** 읽은 글이 비었으면 사진에서 QR을 찾지 못한 것이다 */
  | { name: 'unknown'; text: string }
  | { name: 'elsewhere'; qr: Qr }
  | { name: 'sent' }

/**
 * S-10 QR 입장. 사장님이 폰으로 쓴다. 들어오면 카메라가 화면 폭을 가득 채워 켜지고,
 * 손님의 QR을 읽으면 바로 확인해 그 자리가 찬다.
 */
export function OwnerScanPage() {
  const { shopId = '' } = useParams()
  const checkIn = useCheckIn(shopId)
  const [step, setStep] = useState<Step>({ name: 'reading' })

  function read(text: string) {
    const qr = readQr(text)
    if (!qr) return setStep({ name: 'unknown', text })
    if (qr.shopId !== shopId) return setStep({ name: 'elsewhere', qr })
    setStep({ name: 'sent' })
    // 시끄러운 가게에서도 읽혔는지 손으로 안다.
    navigator.vibrate?.(120)
    checkIn.mutate({ code: qr.value })
  }

  return (
    <div className="max-lg:pb-20">
      <div className="max-lg:sr-only">
        <PageTitle>QR 입장</PageTitle>
      </div>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 lg:gap-4">
        {step.name === 'reading' ? (
          <Camera shopId={shopId} onRead={read} onError={(reason) => setStep({ name: 'blocked', reason })} />
        ) : (
          <section>
            {step.name === 'blocked' && (
              <Message title="카메라를 켤 수 없어요">
                {step.reason}
                <PhotoButton onRead={read} />
                <p className="mt-4 text-[0.9375rem]">사장님 폰의 기본 카메라로 손님의 QR을 찍어도 돼요.</p>
              </Message>
            )}
            {step.name === 'unknown' && (
              <Message title={step.text ? '골목 외야석의 QR이 아니에요' : 'QR을 찾지 못했어요'}>
                손님의 티켓을 다시 확인해 주세요.
                <PhotoButton onRead={read} />
              </Message>
            )}
            {step.name === 'elsewhere' && (
              <Message title="다른 가게의 예약이에요">
                손님이 예약한 가게에서 확인할 수 있어요.
                <Link to={new URL(qrUrl(step.qr)).pathname} className={buttonClass('sub', 'mt-4 w-full text-ink')}>
                  그 가게로 열기
                </Link>
              </Message>
            )}
            {step.name === 'sent' &&
              (checkIn.data ? (
                <CheckedIn guest={checkIn.data} />
              ) : checkIn.error ? (
                <Message title={checkIn.error.message} />
              ) : (
                <div className="card">
                  <Notice>확인하는 중</Notice>
                </div>
              ))}
            {/* 폰에서는 엄지가 닿는 맨 아래에 붙인다. */}
            {!checkIn.isPending && (
              <div className="safe-bottom max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-rule max-lg:bg-white lg:mt-3">
                <div className="max-lg:p-3">
                  <Button onClick={() => setStep({ name: 'reading' })} className="w-full">
                    {step.name === 'blocked' ? '카메라 다시 켜기' : checkIn.data ? '다음 손님 읽기' : '다시 읽기'}
                  </Button>
                </div>
              </div>
            )}
          </section>
        )}

        <div className="grid gap-3 lg:gap-4">
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-bold">예약 코드로 확인</h2>
            <CodeEntry shopId={shopId} />
          </section>
          {/* 방금 확인했으면 어느 자리가 찼는지부터 보인다. */}
          <section className={`card p-5 ${checkIn.data && step.name === 'sent' ? 'order-first' : ''}`}>
            <h2 className="mb-4 text-lg font-bold">지금 자리</h2>
            <ShopFloor shopId={shopId} />
          </section>
        </div>
      </div>
    </div>
  )
}

interface CameraProps {
  shopId: string
  onRead: (text: string) => void
  onError: (reason: string) => void
}

/** 폰에서는 좌우 여백 없이 화면의 반 넘게 쓴다. 가운데 네모는 어디에 대면 되는지 알려 줄 뿐, 어디에 비춰도 읽는다. */
function Camera({ shopId, onRead, onError }: CameraProps) {
  const { data: shops } = useShops()
  return (
    <section className="relative h-[min(64dvh,34rem)] overflow-hidden bg-ink text-white max-lg:-mx-4 max-lg:-mt-5 lg:h-[34rem] lg:rounded-3xl">
      <Suspense fallback={<p className="grid h-full place-items-center text-white/80">카메라를 켜는 중</p>}>
        <QrReader onRead={onRead} onError={onError} />
      </Suspense>
      <div className="pointer-events-none absolute inset-0 grid grid-rows-[1fr_auto_1fr] justify-items-center">
        <p className="mt-5 self-start rounded-full bg-black/55 px-4 py-2 text-sm font-semibold">
          {shops?.find(({ id }) => id === shopId)?.name}
        </p>
        <span aria-hidden="true" className="relative size-56">
          {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl'].map(
            (corner) => (
              <span key={corner} className={`absolute size-10 border-white ${corner}`} />
            ),
          )}
        </span>
        <p className="mb-6 self-end rounded-full bg-black/55 px-4 py-2 font-semibold">손님의 QR을 비춰 주세요</p>
      </div>
    </section>
  )
}

/** 카메라가 막혔을 때 사진 한 장으로 읽는다. 폰에서는 기본 카메라가 열리고, PC에서는 사진을 고른다. */
function PhotoButton({ onRead }: { onRead: (text: string) => void }) {
  const [isReading, setIsReading] = useState(false)

  async function open(photo: File | undefined) {
    if (!photo) return
    setIsReading(true)
    const text = await import('../lib/photo').then(({ readPhoto }) => readPhoto(photo)).catch(() => undefined)
    setIsReading(false)
    onRead(text ?? '')
  }

  return (
    <label
      className={buttonClass(
        'sub',
        'relative mt-4 w-full cursor-pointer text-ink has-focus-visible:outline-2 has-focus-visible:outline-ink',
      )}
    >
      {isReading ? '읽는 중' : '사진으로 읽기'}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        disabled={isReading}
        onChange={({ target }) => void open(target.files?.[0])}
        className="sr-only"
      />
    </label>
  )
}

function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div role="alert" className="card px-5 py-8 text-center">
      <p className="text-xl font-bold">{title}</p>
      {children && <div className="mt-1.5 text-soft">{children}</div>}
    </div>
  )
}
