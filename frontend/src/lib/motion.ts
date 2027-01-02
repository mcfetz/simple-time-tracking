import type { Transition } from 'motion/react'

export const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 32 }
export const BOUNCE: Transition = { type: 'spring', stiffness: 380, damping: 22 }
export const SHEET: Transition = { type: 'spring', stiffness: 380, damping: 38 }
export const GLIDE: Transition = { duration: 0.42, ease: [0.32, 0.72, 0, 1] }
