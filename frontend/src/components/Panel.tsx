import type { ReactNode } from 'react'

interface PanelProps {
  title: string
  /** 제목 오른쪽에 둘 것 */
  aside?: ReactNode
  children: ReactNode
  className?: string
}

/** 관리 화면의 흰 상자 하나. 한 상자에 이야기 하나만 담는다. */
export function Panel({ title, aside, children, className = '' }: PanelProps) {
  return (
    <section className={`card min-w-0 p-5 lg:p-6 ${className}`}>
      <div className="mb-4 flex min-h-7 items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside && <div className="shrink-0 text-[0.9375rem] text-muted">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

/** 맨 위의 숫자들. 폰에서는 둘씩, PC에서는 한 줄에 넷이다. */
export function Tiles({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{children}</dl>
}

interface TileProps {
  label: string
  value: ReactNode
  /** 값이 무엇을 뜻하는지 한 줄로 */
  note?: ReactNode
  isMain?: boolean
}

export function Tile({ label, value, note, isMain = false }: TileProps) {
  return (
    <div className={`card min-w-0 p-4 lg:p-5 ${isMain ? 'border-accent! bg-accent! text-white' : ''}`}>
      <dt className={`text-[0.9375rem] ${isMain ? 'text-white/85' : 'text-soft'}`}>{label}</dt>
      <dd className="mt-1 text-2xl leading-tight font-bold tracking-tight lg:text-3xl">{value}</dd>
      {note && <dd className={`mt-1 text-sm ${isMain ? 'text-white/85' : 'text-muted'}`}>{note}</dd>}
    </div>
  )
}
