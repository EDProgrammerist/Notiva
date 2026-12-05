import type { ReactNode } from 'react'

const paths = {
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  upRight: <path d="M6 18 18 6M8 6h10v10" />,
  notebook: <><path d="M6 4h11a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2V6a2 2 0 0 1 1-2Zm1 11h12M9 8h6m-6 3h4" /><path d="M5 17a2 2 0 0 1 2-2" /></>,
  camera: <><path d="M4 6v3m0-3a2 2 0 0 1 2-2h3m6 0h3a2 2 0 0 1 2 2v3m0 6v3a2 2 0 0 1-2 2h-3m-6 0H6a2 2 0 0 1-2-2v-3" /><circle cx="12" cy="12" r="3" /></>,
  edit: <><path d="M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6M9 15l1-4 7-7a2 2 0 0 1 3 3l-7 7-4 1Zm6-9 3 3" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  quiz: <><path d="M8 4h8l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2Zm8 0v4h3M8 13l2 2 4-4m-6 6h7" /></>,
  retake: <path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
} satisfies Record<string, ReactNode>

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
