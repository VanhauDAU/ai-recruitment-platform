import { useContext } from 'react'
import LoginPromptContext from './login-prompt-context'

export function useLoginPrompt() {
  return useContext(LoginPromptContext) || { promptLogin: () => {} }
}

export default useLoginPrompt
