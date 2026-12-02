/** IP trên dòng đầu, User-Agent rút gọn dòng dưới (đủ để nhận ra thiết bị lạ). */
export function NetworkCell({ ip, userAgent, country }) {
  return (
    <div>
      <div className="sa-mono">{ip || '—'}{country ? ` · ${country}` : ''}</div>
      {userAgent && <div className="sa-sub sa-ua" title={userAgent}>{userAgent}</div>}
    </div>
  )
}
