import {
  ArrowRightIcon,
  BriefcaseBusinessIcon,
  CheckIcon,
  ChevronDownIcon,
  GraduationCapIcon,
  InfoIcon,
  LanguagesIcon,
  LightbulbIcon,
  MapPinIcon,
  MinusIcon,
  TrendingUpIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import {
  FIT_BANDS,
  bandOf,
  confidenceLabel,
  criterionLabel,
  criterionStatusLabel,
  groupMissingSkills,
} from '@/entities/application/job-fit'
import JobFitMascot from './JobFitMascot'
import { useCountUp, useRevealed } from './use-reveal'

const MASCOT_BY_BAND = {
  very_high: { emotion: 'success', pose: 'thumbsUp' },
  high: { emotion: 'happy', pose: 'neutral' },
  medium: { emotion: 'thinking', pose: 'checklist' },
  low: { emotion: 'thinking', pose: 'neutral' },
}

const CRITERION_ICONS = {
  skills: WrenchIcon,
  experience: BriefcaseBusinessIcon,
  education: GraduationCapIcon,
  position_level: TrendingUpIcon,
  languages: LanguagesIcon,
  location: MapPinIcon,
}

const REQUIREMENT_ICONS = {
  met: { icon: <CheckIcon />, label: 'Đạt' },
  partial: { icon: <MinusIcon />, label: 'Có liên quan, chưa rõ' },
  unmet: { icon: <XIcon />, label: 'Chưa thấy trong CV' },
}

function FitScale({ score, revealed }) {
  const current = bandOf(score)
  return (
    <div className="jf-scale" role="img" aria-label={`${score} điểm, mức ${current.label()}`}>
      <div className="jf-scale__track">
        {FIT_BANDS.map((band, index) => {
          const to = FIT_BANDS[index + 1]?.from ?? 100
          return (
            <span
              key={band.key}
              className={`jf-scale__band jf-scale__band--${band.key}${band.key === current.key ? ' is-current' : ''}`}
              style={{ flexGrow: to - band.from }}
            >
              {band.from > 0 && <span className="jf-scale__tick">{band.from}</span>}
            </span>
          )
        })}
        <span
          className={`jf-scale__marker jf-scale__marker--${current.key}`}
          style={{ left: revealed ? `${Math.min(Math.max(score, 1), 99)}%` : '0%' }}
        />
      </div>
    </div>
  )
}

function Criterion({ component, order, revealed, open }) {
  const scored = component.status === 'ok'
  const Icon = CRITERION_ICONS[component.key] || InfoIcon
  return (
    <li>
      <details className="jf-criterion" open={open}>
        <summary className="jf-criterion__head">
          <span className="jf-criterion__icon" aria-hidden="true"><Icon /></span>
          <span className="jf-criterion__name">{criterionLabel(component.key)}</span>
          {scored ? (
            <>
              <span className={`jf-meter jf-meter--${bandOf(component.score).key}`} aria-hidden="true">
                <span style={{ width: revealed ? `${component.score}%` : 0, transitionDelay: `${order * 90}ms` }} />
              </span>
              <span className="jf-criterion__score">{component.score}</span>
            </>
          ) : <span className="jf-criterion__status">{criterionStatusLabel(component.status)}</span>}
          <ChevronDownIcon className="jf-criterion__caret" aria-hidden="true" />
        </summary>
        {component.summary && <p className="jf-criterion__summary">{component.summary}</p>}
      </details>
    </li>
  )
}

function MatchedSkill({ skill }) {
  return (
    <li className="jf-skill">
      <span className="jf-skill__name">
        {skill.name}
        {skill.importance === 'preferred' && <span className="jf-tag">nên có</span>}
        {skill.match_type === 'semantic' && <span className="jf-tag">viết khác tên</span>}
        {!skill.evidence && <span className="jf-tag jf-tag--warn">chỉ liệt kê</span>}
      </span>
      {skill.evidence && <q className="jf-quote">{skill.evidence}</q>}
    </li>
  )
}

function modelNames(meta = {}) {
  return [meta.model_version, meta.reranker_version].filter(Boolean).join(' + ')
}

function Overview({ result, revealed, onShowSuggestions }) {
  const { components, suggestions } = result
  const scores = components.filter((component) => component.status === 'ok').map((component) => component.score)
  const weakest = Math.min(...scores)
  const first = suggestions.find((item) => item.priority === 'high') || suggestions[0]
  return (
    <>
      <ul className="jf-criteria jf-card">
        {components.map((component, order) => (
          <Criterion
            key={component.key}
            component={component}
            order={order}
            revealed={revealed}
            open={component.status === 'ok' && component.score === weakest && weakest < 80}
          />
        ))}
      </ul>
      {first && (
        <div className="jf-next">
          <span className="jf-next__icon" aria-hidden="true"><LightbulbIcon /></span>
          <div className="jf-next__body">
            <p className="jf-next__title">{m.candidate_job_fit_next_step()}</p>
            <p className="jf-next__text">{first.message}</p>
            {suggestions.length > 1 && (
              <button type="button" className="jf-textlink" onClick={onShowSuggestions}>
                {m.candidate_job_fit_all_suggestions({ count: suggestions.length })}
                <ArrowRightIcon aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
      <p className="jf-note">
        <InfoIcon aria-hidden="true" /> {result.disclaimer}
      </p>
    </>
  )
}

function Skills({ skills, missing }) {
  return (
    <div className="jf-skills">
      <div className="jf-card jf-card--pad">
        <p className="jf-subheading">Có trong CV <span>{skills.matched.length}</span></p>
        {skills.matched.length ? (
          <ul className="jf-list">{skills.matched.map((skill) => <MatchedSkill key={skill.name} skill={skill} />)}</ul>
        ) : <p className="jf-empty">Chưa thấy kỹ năng nào của tin trong CV.</p>}
      </div>
      <div className="jf-card jf-card--pad">
        <p className="jf-subheading">Còn thiếu <span>{missing.length}</span></p>
        {missing.length ? (
          <ul className="jf-chips">
            {missing.map((skill) => (
              <li key={skill.key} className={`jf-chip${skill.importance === 'required' ? ' jf-chip--required' : ''}`}>
                {skill.importance === 'required' && <XIcon aria-hidden="true" />}
                {skill.names.join(' hoặc ')}{skill.importance === 'required' ? '' : ' (nên có)'}
              </li>
            ))}
          </ul>
        ) : <p className="jf-empty">CV có đủ kỹ năng tin liệt kê.</p>}
      </div>
    </div>
  )
}

function Requirements({ requirements, reached }) {
  return (
    <div className="jf-card jf-requirements">
      <div className="jf-requirements__head">
        <p className="jf-subheading">Yêu cầu của tin: CV nói tới {reached}/{requirements.length}</p>
        <ul className="jf-legend" aria-hidden="true">
          {Object.entries(REQUIREMENT_ICONS).map(([status, { icon, label }]) => (
            <li key={status} className={`jf-requirement--${status}`}><span className="jf-requirement__icon">{icon}</span>{label}</li>
          ))}
        </ul>
      </div>
      <ul className="jf-list jf-list--rows">
        {requirements.map((row, index) => (
          <li key={`${index}-${row.text}`} className={`jf-requirement jf-requirement--${row.status}`}>
            <span className="jf-requirement__icon" role="img" aria-label={REQUIREMENT_ICONS[row.status].label}>
              {REQUIREMENT_ICONS[row.status].icon}
            </span>
            <span className="jf-requirement__body">
              <span>{row.text}</span>
              {row.evidence && <q className="jf-quote">{row.evidence}</q>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Suggestions({ suggestions }) {
  return (
    <ol className="jf-suggestions">
      {suggestions.map((item, index) => (
        <li key={item.code} className="jf-suggestion">
          <span className="jf-suggestion__index" aria-hidden="true">{index + 1}</span>
          <div className="jf-suggestion__body">
            <span className={`jf-suggestion__tag jf-suggestion__tag--${item.priority === 'high' ? 'high' : 'normal'}`}>
              {item.priority === 'high' ? m.candidate_job_fit_priority_high() : m.candidate_job_fit_priority_normal()}
            </span>
            <p>{item.message}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function JobFitResult({ result, actions }) {
  const { overall, components, skills, requirements, suggestions } = result
  const [tab, setTab] = useState('overview')
  const band = bandOf(overall.score)
  const shownScore = useCountUp(overall.score)
  const revealed = useRevealed()
  const reached = requirements.filter((row) => row.status !== 'unmet').length
  const missing = groupMissingSkills(skills.missing)
  const units = components.find((component) => component.key === 'skills')?.detail?.units
    || { met: skills.matched.length, total: skills.matched.length + missing.length }
  const models = modelNames(result.meta)
  const confidence = confidenceLabel(overall.confidence)
  const tabs = [
    { key: 'overview', label: m.candidate_job_fit_tab_overview() },
    { key: 'skills', label: m.candidate_job_fit_tab_skills(), count: units.total ? `${units.met}/${units.total}` : '' },
    requirements.length > 0 && { key: 'requirements', label: m.candidate_job_fit_tab_requirements(), count: `${reached}/${requirements.length}` },
    suggestions.length > 0 && { key: 'suggestions', label: m.candidate_job_fit_tab_suggestions(), count: suggestions.length },
  ].filter(Boolean)

  function handleKeyDown(event) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    const next = tabs[(tabs.findIndex((item) => item.key === tab) + step + tabs.length) % tabs.length].key
    setTab(next)
    document.getElementById(`jf-tab-${next}`)?.focus()
  }

  return (
    <div className="jf-result">
      <section className="jf-verdict" aria-labelledby="jf-verdict-title">
        <JobFitMascot className="jf-verdict__mascot" size={96} look={MASCOT_BY_BAND[band.key]} />
        <div className="jf-verdict__main">
          <p className="jf-verdict__overline">{m.candidate_job_fit_verdict_overline()}</p>
          <p id="jf-verdict-title" className={`jf-verdict__label jf-verdict__label--${band.key}`}>
            {overall.label}
          </p>
          {confidence && <p className="jf-verdict__confidence">{confidence}</p>}
        </div>
        <p className="jf-verdict__score">
          <strong>{shownScore}</strong>
          <span>/100</span>
        </p>
        <FitScale score={overall.score} revealed={revealed} />
      </section>

      <div role="tablist" aria-label={m.candidate_job_fit_tabs_label()} className="jf-tabs" onKeyDown={handleKeyDown}>
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            id={`jf-tab-${item.key}`}
            aria-selected={tab === item.key}
            aria-controls="jf-tabpanel"
            tabIndex={tab === item.key ? 0 : -1}
            onClick={() => setTab(item.key)}
            className="jf-tabs__tab"
          >
            {item.label}
            {item.count !== undefined && item.count !== '' && <span className="jf-tabs__count">{item.count}</span>}
          </button>
        ))}
      </div>

      <div key={tab} role="tabpanel" id="jf-tabpanel" aria-labelledby={`jf-tab-${tab}`} tabIndex={0} className="jf-panel">
        {tab === 'overview' && <Overview result={result} revealed={revealed} onShowSuggestions={() => setTab('suggestions')} />}
        {tab === 'skills' && <Skills skills={skills} missing={missing} />}
        {tab === 'requirements' && <Requirements requirements={requirements} reached={reached} />}
        {tab === 'suggestions' && <Suggestions suggestions={suggestions} />}
      </div>

      {(models || actions) && (
        <footer className="jf-foot">
          {models && <p className="jf-model">{m.candidate_job_fit_model({ models })}</p>}
          {actions}
        </footer>
      )}
    </div>
  )
}
