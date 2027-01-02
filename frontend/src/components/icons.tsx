import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function IconToday() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  )
}

export function IconCalendar() {
  return (
    <Icon>
      <rect x="4" y="5" width="16" height="15" rx="3.5" />
      <path d="M4 10h16M8.5 3v3.5M15.5 3v3.5" />
    </Icon>
  )
}

export function IconReports() {
  return (
    <Icon>
      <path d="M6 19v-6M12 19V5M18 19v-9" />
    </Icon>
  )
}

export function IconSettings() {
  return (
    <Icon>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="3" />
      <circle cx="8" cy="17" r="3" />
    </Icon>
  )
}

export function IconOffice() {
  return (
    <Icon>
      <path d="M5 20V6l8-3v17M13 9l6 2v9M3 20h18M9 9v.01M9 13v.01" />
    </Icon>
  )
}

export function IconHome() {
  return (
    <Icon>
      <path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19zM10 20v-6h4v6" />
    </Icon>
  )
}

export function IconBack() {
  return (
    <Icon>
      <path d="M14.5 5.5L8 12l6.5 6.5" />
    </Icon>
  )
}

export function IconForward() {
  return (
    <Icon>
      <path d="M9.5 5.5L16 12l-6.5 6.5" />
    </Icon>
  )
}

export function IconPlus() {
  return (
    <Icon>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  )
}
