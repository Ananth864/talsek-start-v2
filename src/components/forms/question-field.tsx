import type { FormQuestion } from '#/integrations/supabase/types'
import { InputField, SelectField, TextareaField } from './fields'

type QuestionFieldProps = {
  question: FormQuestion
  value: string
  onChange: (value: string) => void
  label?: string
  id?: string
  disabled?: boolean
  preview?: boolean
}

/** Preview and Applicant forms use the same controls and question rules. */
export function QuestionField({
  question: q,
  value,
  onChange,
  label = q.label,
  id = q.id,
  disabled,
  preview,
}: QuestionFieldProps) {
  const common = {
    id,
    value,
    disabled,
    label: (
      <>
        {label}
        {q.required ? <span className="text-destructive"> *</span> : null}
      </>
    ),
    placeholder: q.placeholder,
  }
  if (q.type === 'select' && q.options?.length) {
    return (
      <SelectField
        {...common}
        options={q.options}
        onValueChange={onChange}
        placeholder={q.placeholder || 'Select…'}
      />
    )
  }
  if (q.type === 'file')
    return <InputField {...common} type="file" value={undefined} disabled />
  if (q.isCustom || (q.type === 'text' && q.baseId !== 'name')) {
    return (
      <TextareaField
        {...common}
        rows={q.isCustom ? 4 : 2}
        onChange={(e) => onChange(e.target.value)}
        description={
          q.isCustom
            ? `${value.trim().split(/\s+/).filter(Boolean).length} / 150 words`
            : undefined
        }
      />
    )
  }
  return (
    <InputField
      {...common}
      type={
        q.type === 'email' || q.type === 'url'
          ? q.type
          : q.type === 'number' && q.baseId !== 'phone'
            ? 'number'
            : 'text'
      }
      step={q.type === 'number' ? 'any' : undefined}
      inputMode={q.baseId === 'phone' ? 'tel' : undefined}
      onChange={(e) => onChange(e.target.value)}
      data-testid={
        !preview && ['name', 'email', 'phone'].includes(q.baseId)
          ? `apply-${q.baseId}`
          : undefined
      }
    />
  )
}
