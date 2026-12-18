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
    <div className="mb-5">
      <h1 className="text-2xl leading-snug font-bold tracking-[-0.01em]">{children}</h1>
      {aside && <div className="mt-1 text-soft">{aside}</div>}
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-[0.9375rem] font-semibold text-soft">{children}</h2>
}

/** 폰 화면에서 이야기가 바뀌는 곳. 상자로 묶지 않고 굵은 띠로 가른다. */
export function Band() {
  return <div aria-hidden="true" className="-mx-6 my-6 h-3 bg-chalk" />
}

/** 아직 보일 것이 없을 때. 까닭 한 줄과 할 일 하나만 둔다. */
export function Empty({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="py-4">
      <p className="text-xl leading-snug font-bold">{title}</p>
      {children && <div className="mt-1.5 text-soft">{children}</div>}
    </div>
  )
}

/** 목록 줄 오른쪽의 상태. 지금 볼 것만 진하게 쓴다. */
export function Tag({ isStrong = false, children }: { isStrong?: boolean; children: ReactNode }) {
  return (
    <span
      className={`shrink-0 text-[0.9375rem] whitespace-nowrap ${isStrong ? 'font-bold' : 'text-muted'}`}
    >
      {children}
    </span>
  )
}

export function ErrorText({ error }: { error: Error | null | undefined }) {
  return error ? (
    <p role="alert" className="mt-2.5 text-[0.9375rem] text-alert">
      {error.message}
    </p>
  ) : null
}

interface ChoiceProps<T extends string | number> {
  legend: string
  name: string
  options: { value: T; label: ReactNode; isDisabled?: boolean }[]
  value: T | undefined
  onChange: (value: T) => void
  /** 폭이 제각각이거나 개수가 많으면 줄을 바꾼다. 아니면 한 줄에 고르게 나눈다. */
  isWrapping?: boolean
  /** 아래 목록을 가르는 것은 탭으로 보인다. 이름은 화면 읽기 프로그램에만 들린다. */
  isTab?: boolean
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
  isTab = false,
  className = '',
}: ChoiceProps<T>) {
  const look = isTab
    ? 'min-h-12 gap-2 font-medium text-muted has-checked:font-bold has-checked:text-ink has-checked:shadow-[inset_0_-2px_var(--color-ink)]'
    : 'min-h-14 rounded-xl bg-chalk text-lg font-semibold hover:bg-chalk-deep has-checked:bg-white has-checked:shadow-[inset_0_0_0_2px_var(--color-ink)]'
  const line = isTab ? 'border-b border-rule' : 'gap-2'
  return (
    <fieldset className={className}>
      <legend className={isTab ? 'sr-only' : 'mb-3 text-[1.0625rem] font-bold'}>{legend}</legend>
      <div className={isWrapping ? `flex flex-wrap ${line}` : `grid auto-cols-fr grid-flow-col ${line}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex cursor-pointer items-center justify-center whitespace-nowrap transition-colors ${look} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink has-disabled:cursor-not-allowed has-disabled:opacity-45 ${isWrapping ? (isTab ? 'mr-7' : 'px-4') : 'px-1'}`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              disabled={option.isDisabled}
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
  const button = 'grid size-11 shrink-0 place-items-center text-xl leading-none disabled:text-faint'
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-xl bg-chalk">
      <button
        type="button"
        aria-label={`${label} 줄이기`}
        disabled={disabled || value - step < min}
        onClick={() => onChange(value - step)}
        className={button}
      >
        −
      </button>
      <output className="min-w-10 text-center font-semibold">
        {value.toLocaleString('ko-KR')}
        {unit}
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

/** 이름은 왼쪽, 값은 오른쪽. `dl` 안에 쓴다. */
export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-1.5 text-base">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  )
}
