import type { ReactNode } from 'react'

export function Notice({ children }: { children: ReactNode }) {
  return <div className="px-4 py-12 text-center text-night/70">{children}</div>
}
