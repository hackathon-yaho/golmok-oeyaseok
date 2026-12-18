import { Link } from 'react-router'

const ROLES = [
  { to: '/fan', name: '팬', description: '경기를 골라 골목 가게에 자리를 잡습니다' },
  { to: '/owner', name: '사장님', description: '예보를 보고 자리를 내놓습니다' },
  { to: '/city', name: '서울시', description: '경기별 리포트를 봅니다' },
]

export function HomePage() {
  return (
    <>
      <h1 className="text-3xl font-bold text-field">골목 외야석</h1>
      <p className="mt-2 text-night/80">표를 못 구한 밤, 잠실새내 골목에서 함께 봅니다.</p>
      <nav aria-label="역할" className="mt-6 grid gap-3 sm:grid-cols-3">
        {ROLES.map(({ to, name, description }) => (
          <Link
            key={to}
            to={to}
            className="rounded-xl border border-night/10 bg-white p-5 hover:border-field"
          >
            <span className="text-xl font-semibold">{name}</span>
            <span className="mt-1 block text-sm text-night/70">{description}</span>
          </Link>
        ))}
      </nav>
    </>
  )
}
