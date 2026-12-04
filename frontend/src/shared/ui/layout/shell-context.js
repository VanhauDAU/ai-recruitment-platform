import { createContext, use } from 'react'

export const ShellContext = createContext({ collapsed: false, closeDrawer: () => {} })

export function useShell() {
  return use(ShellContext)
}
