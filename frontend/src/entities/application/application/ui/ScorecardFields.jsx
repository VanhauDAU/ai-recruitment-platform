import { m } from '@/shared/config/i18n'
import { FormField, RadioGroup, Rating, Textarea } from '@/shared/ui/core'
import { REVIEW_RECOMMENDATIONS } from '../lib/application-status'

/**
 * Các trường của phiếu chấm (đề xuất, mức phù hợp, điểm mạnh, điều còn băn khoăn), đặt
 * trong `FormProvider`: dùng chung cho link người ngoài và phiếu theo vòng phỏng vấn.
 */
export default function ScorecardFields() {
  return (
    <>
      <FormField
        name="recommendation"
        label={m.employer_workspace_scorecard_recommendation()}
        rules={{ required: m.employer_workspace_scorecard_recommendation_required() }}
        group
      >
        <RadioGroup direction="row" options={REVIEW_RECOMMENDATIONS} />
      </FormField>
      <FormField name="rating" label={m.employer_workspace_scorecard_fit()} group>
        {(field) => <Rating label={m.employer_workspace_scorecard_fit()} value={field.value} onChange={field.onChange} />}
      </FormField>
      <FormField name="strengths" label={m.employer_workspace_scorecard_strengths()}>
        <Textarea rows={3} maxLength={2000} showCount placeholder={m.employer_workspace_scorecard_strengths_placeholder()} />
      </FormField>
      <FormField name="concerns" label={m.employer_workspace_scorecard_concerns()}>
        <Textarea rows={3} maxLength={2000} showCount placeholder={m.employer_workspace_scorecard_concerns_placeholder()} />
      </FormField>
    </>
  )
}
