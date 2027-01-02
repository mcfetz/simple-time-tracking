import { motion } from 'motion/react'
import { useId } from 'react'
import { SPRING } from '../lib/motion'

type SegmentedProps<T extends string> = {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  const id = useId()
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.value === value ? <motion.span className="segmentedMark" layoutId={id} transition={SPRING} /> : null}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  )
}
