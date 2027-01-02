export type Toast = { id: number; text: string }

let current: Toast | null = null
let counter = 0
let timer: number | undefined
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function toast(text: string) {
  counter += 1
  current = { id: counter, text }
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    current = null
    emit()
  }, Math.max(3600, text.length * 65))
  emit()
}

export function getToast(): Toast | null {
  return current
}

export function subscribeToast(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
