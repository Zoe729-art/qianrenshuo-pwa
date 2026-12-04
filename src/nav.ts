import { createContext, useContext } from 'react'

export type Tab = 'feed' | 'invite' | 'messages' | 'me'

export interface Route {
  page: string
  params?: Record<string, string>
}

export interface Nav {
  tab: Tab
  stack: Route[]
  setTab: (t: Tab) => void
  push: (page: string, params?: Record<string, string>) => void
  pop: () => void
  replace: (page: string, params?: Record<string, string>) => void
  toast: (msg: string) => void
  sheet: (node: React.ReactNode | null) => void
  confirm: (opts: { title: string; message: string; ok?: string; cancel?: string; danger?: boolean }) => Promise<boolean>
}

export const NavCtx = createContext<Nav>(null as unknown as Nav)

export function useNav() {
  return useContext(NavCtx)
}
