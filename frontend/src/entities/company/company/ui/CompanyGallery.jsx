import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Lightbox } from '@/shared/ui/core'

/** Thư viện ảnh của trang công ty: bấm ảnh để xem phóng to (←/→ chuyển ảnh). */
export default function CompanyGallery({ items, title }) {
  const [openIndex, setOpenIndex] = useState(null)
  const images = items.map((item, index) => ({ src: item.image_url, alt: item.caption || `${title} ${index + 1}` }))

  return (
    <>
      <ul className="ds-native company-profile-gallery">
        {items.map((item, index) => (
          <li key={`${item.image_url}-${index}`}>
            <figure>
              <button
                type="button"
                className="company-profile-gallery__frame"
                title={m.company_gallery_view_photo()}
                onClick={() => setOpenIndex(index)}
              >
                <img src={item.image_url} alt={images[index].alt} loading="lazy" decoding="async" className="company-profile-gallery__image" />
              </button>
              {item.caption && <figcaption>{item.caption}</figcaption>}
            </figure>
          </li>
        ))}
      </ul>
      <Lightbox images={images} index={openIndex} onIndexChange={setOpenIndex} onClose={() => setOpenIndex(null)} />
    </>
  )
}
