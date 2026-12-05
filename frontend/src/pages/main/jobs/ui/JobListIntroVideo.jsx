import { useState } from 'react'
import { PlayIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'

const VIDEO_ID = 'fE5TAuLuezA'
const HIGHLIGHTS = [
  ['cv', m.candidate_job_intro_video_point_cv],
  ['match', m.candidate_job_intro_video_point_match],
  ['reco', m.candidate_job_intro_video_point_reco],
]

// Chỉ tải iframe YouTube khi người dùng bấm phát: trang danh sách việc làm không phải gánh ~1 MB script của player.
export default function JobListIntroVideo() {
  const [playing, setPlaying] = useState(false)

  return (
    <section className="job-intro-video" aria-labelledby="job-intro-video-title">
      <div>
        <span className="job-intro-video__eyebrow">{m.candidate_job_intro_video_eyebrow()}</span>
        <h2 id="job-intro-video-title" className="job-intro-video__title">{m.candidate_job_intro_video_title()}</h2>
        <p className="job-intro-video__desc">{m.candidate_job_intro_video_desc()}</p>
        <ul className="job-intro-video__list">
          {HIGHLIGHTS.map(([key, label]) => <li key={key}>{label()}</li>)}
        </ul>
      </div>

      <div className="job-intro-video__player">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0`}
            title={m.candidate_job_intro_video_frame_title()}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} aria-label={m.candidate_job_intro_video_play()}>
            <img
              src={`https://i.ytimg.com/vi_webp/${VIDEO_ID}/maxresdefault.webp`}
              alt=""
              loading="lazy"
              decoding="async"
              width="1280"
              height="720"
            />
            <span className="job-intro-video__play"><PlayIcon aria-hidden="true" /></span>
          </button>
        )}
      </div>
    </section>
  )
}
