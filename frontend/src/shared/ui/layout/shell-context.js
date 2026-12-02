import { createContext, use } from 'react'

/** Sidebar đang thu thành rail (chỉ icon) hay không; NavMenu đổi cách hiển thị theo đó. */
export const ShellContext = createContext({ collapsed: false, closeDrawer: () => {} })

export function useShell() {
  return use(ShellContext)
}
