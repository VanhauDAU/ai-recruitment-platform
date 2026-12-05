import { GoogleReCaptchaProvider } from 'react-google-recaptcha-v3'
import CandidateLoginContent from './CandidateLoginContent'

export default function LoginModalContent({ onSuccess }) {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}>
      <CandidateLoginContent onSuccess={onSuccess} />
    </GoogleReCaptchaProvider>
  )
}
