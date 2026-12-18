import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { buttonClass, type ButtonTone } from '../lib/button'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: ButtonTone
}

export function Button({ tone, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(tone, className)} {...props} />
}

export function PageTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3.5 flex flex-wrap items-end md:mb-5 justify-between gap-x-4 gap-y-2">
      <h1 className="font-sign text-[1.625rem] leading-tight md:text-[2.5rem]">{children}</h1>
      {aside}
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-lg font-bold">{children}</h2>
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-rule bg-white ${className}`}>{children}</section>
  )
}

const TAG = {
  plain: 'bg-chalk text-muted',
  good: 'bg-fence-soft text-grass-dark',
  alert: 'bg-stitch-soft text-stitch',
  line: 'bg-line text-ink',
}

export function Tag({ tone = 'plain', children }: { tone?: keyof typeof TAG; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[0.8125rem] font-semibold whitespace-nowrap ${TAG[tone]}`}
    >
      {children}
    </span>
  )
}

export function ErrorText({ error }: { error: Error | null | undefined }) {
  return error ? (
    <p role="alert" className="mt-2 text-sm font-medium text-stitch">
      {error.message}
    </p>
  ) : null
}

interface ChoiceProps<T extends string | number> {
  legend: string
  name: string
  options: { value: T; label: ReactNode }[]
  value: T | undefined
  onChange: (value: T) => void
  /** 폭이 제각각이거나 개수가 많으면 줄을 바꾼다. 아니면 한 줄에 고르게 나눈다. */
  isWrapping?: boolean
  className?: string
}

/** 하나만 고르는 줄. 화면에는 버튼처럼 보이지만 라디오라 키보드로도 고를 수 있다. */
export function Choice<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  isWrapping = false,
  className = '',
}: ChoiceProps<T>) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className={isWrapping ? 'flex flex-wrap gap-2' : 'grid auto-cols-fr grid-flow-col gap-1.5'}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-rule bg-white px-1 font-semibold whitespace-nowrap transition-colors hover:border-ink/40 has-checked:border-fence has-checked:bg-fence has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-grass ${isWrapping ? 'min-w-14 px-4' : ''}`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface StepperProps {
  label: string
  unit: string
  value: number
  min?: number
  step?: number
  disabled?: boolean
  onChange: (value: number) => void
}

export function Stepper({ label, unit, value, min = 0, step = 1, disabled, onChange }: StepperProps) {
  const button =
    'grid size-12 shrink-0 place-items-center rounded-lg border border-rule bg-white text-2xl leading-none transition-colors hover:border-ink/40 disabled:opacity-35'
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`${label} 줄이기`}
        disabled={disabled || value - step < min}
        onClick={() => onChange(value - step)}
        className={button}
      >
        −
      </button>
      <output className="min-w-16 px-1 text-center font-bold tabular-nums">
        <span className="text-xl">{value.toLocaleString('ko-KR')}</span>
        <span className="ml-0.5 text-sm font-medium text-muted">{unit}</span>
      </output>
      <button
        type="button"
        aria-label={`${label} 늘리기`}
        disabled={disabled}
        onClick={() => onChange(value + step)}
        className={button}
      >
        +
      </button>
    </div>
  )
}

export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold md:text-2xl">{children}</dd>
    </div>
  )
}
