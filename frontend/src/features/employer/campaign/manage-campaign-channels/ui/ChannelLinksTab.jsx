import { Copy, Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, Field, Select, Skeleton } from '@/shared/ui/core'
import { copyText, linkLabel } from '../lib/channel-kinds'

const QR_SIZE = 168

// Mã QR vẽ bằng thư viện tải lười thành ảnh PNG (dùng luôn cho nút tải).
function useQrImage(url) {
  const [image, setImage] = useState({ url: '', src: '' })
  useEffect(() => {
    let active = true
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(url, { width: QR_SIZE * 2, margin: 1 }))
      .then((src) => active && setImage({ url, src }))
      .catch(() => active && setImage({ url, src: '' }))
    return () => {
      active = false
    }
  }, [url])
  return image.url === url ? image.src : ''
}

/**
 * Mọi link theo dõi của kênh (trang chiến dịch, trang công ty, từng tin) và mã QR của một link.
 * Bấm hay quét link nào cũng được tính cho kênh này.
 */
export default function ChannelLinksTab({ channel }) {
  const [qrKey, setQrKey] = useState(channel.links[0]?.key)
  const qrLink = channel.links.find((link) => link.key === qrKey) || channel.links[0]
  const qr = useQrImage(qrLink?.url || '')

  function downloadQr() {
    const anchor = document.createElement('a')
    anchor.href = qr
    anchor.download = `qr-${channel.label}-${qrLink.key}.png`
    anchor.click()
  }

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-[13px] text-fg-muted">{m.employer_campaign_link_note({ label: channel.label })}</p>
        <ul className="flex flex-col gap-3">
          {channel.links.map((link) => (
            <li key={link.key} className="flex flex-col gap-1">
              <span className="text-[13px] font-medium text-fg">{linkLabel(link)}</span>
              <div className="flex flex-col gap-2 sm:flex-row">
                <code className="min-w-0 flex-1 rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-[13px] break-all text-fg">{link.url}</code>
                <Button
                  size="sm"
                  icon={<Copy aria-hidden />}
                  aria-label={m.employer_campaign_link_copy_aria({ label: linkLabel(link) })}
                  onClick={() => copyText(link.url, 'link', message)}
                >
                  {m.employer_campaign_link_copy()}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {qrLink && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-line p-4 lg:w-60">
          <Field label={m.employer_campaign_link_qr_for()} className="w-full">
            <Select
              size="sm"
              value={qrLink.key}
              onChange={setQrKey}
              options={channel.links.map((link) => ({ value: link.key, label: linkLabel(link) }))}
            />
          </Field>
          {qr
            ? <img src={qr} width={QR_SIZE} height={QR_SIZE} alt={m.employer_campaign_link_qr_alt({ label: linkLabel(qrLink) })} />
            : <Skeleton width={QR_SIZE} height={QR_SIZE} />}
          <Button size="sm" icon={<Download aria-hidden />} disabled={!qr} onClick={downloadQr}>{m.employer_campaign_link_download_qr()}</Button>
        </div>
      )}
    </div>
  )
}
