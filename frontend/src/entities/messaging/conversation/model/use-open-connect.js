import { useNavigate } from 'react-router'
import { connectPath, connectTarget } from '../lib/connect-paths'

export function useOpenConnect(portal) {
  const navigate = useNavigate()
  return (conversationId = '') => {
    const path = connectPath(portal, conversationId)
    const target = connectTarget(portal)
    if (!target || !window.open(path, target)) navigate(path)
  }
}
