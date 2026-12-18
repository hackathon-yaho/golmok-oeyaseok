import { Link, useParams } from 'react-router'
import { useCheckIn, useShops } from '../api/queries'
import { CheckedIn, ShopFloor } from '../components/CheckIn'
import { Notice, Pending } from '../components/Notice'
import { Button, ErrorText } from '../components/ui'
import { buttonClass } from '../lib/button'
import { readToken } from '../lib/qr'

/** 폰의 기본 카메라로 입장 QR을 찍었을 때 열리는 화면. 사장님이 한 번 눌러 확인한다. */
export function QrPage() {
  const { token = '' } = useParams()
  const qr = readToken(token)
  const shops = useShops()
  const checkIn = useCheckIn(qr?.shopId ?? '')
  if (!shops.data) return <Pending {...shops} />

  const shop = shops.data.find(({ id }) => id === qr?.shopId)
  if (!qr || !shop) return <Notice>읽을 수 없는 QR이에요.</Notice>

  return (
    <div className="mx-auto max-w-md">
      {checkIn.data ? (
        <>
          <CheckedIn guest={checkIn.data} />
          <section className="card mt-3 p-5">
            <h2 className="mb-4 text-lg font-bold">{shop.name}의 자리</h2>
            <ShopFloor shopId={shop.id} />
          </section>
          <Link to={`/owner/${shop.id}/scan`} className={buttonClass('primary', 'mt-4 w-full')}>
            다음 손님 읽기
          </Link>
        </>
      ) : (
        <section className="card p-6 text-center">
          <p className="text-[0.9375rem] text-muted">{shop.category}</p>
          <h1 className="mt-0.5 text-2xl font-bold">{shop.name}</h1>
          <p className="mt-3 text-soft">예약한 손님이 오셨으면 입장을 확인해 주세요.</p>
          <ErrorText error={checkIn.error} />
          <Button
            disabled={checkIn.isPending}
            onClick={() => checkIn.mutate({ code: qr.value })}
            className="mt-5 w-full"
          >
            입장 확인
          </Button>
          <Link
            to={`/owner/${shop.id}`}
            className="mt-2 inline-flex min-h-11 items-center text-[0.9375rem] text-muted underline underline-offset-4 hover:text-ink"
          >
            사장님 화면 열기
          </Link>
        </section>
      )}
    </div>
  )
}
