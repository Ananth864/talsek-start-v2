import { useState } from 'react'
import type { FormQuestion } from '#/integrations/supabase/types'
import { QuestionField } from './question-field'

type FormPreviewProps = {
  questions: FormQuestion[]
  customQuestionText?: Record<string, string>
}

export function FormPreview({
  questions,
  customQuestionText = {},
}: FormPreviewProps) {
  const [values, setValues] = useState<Record<string, string>>({})

  return (
    <div className="space-y-4" data-testid="form-preview">
      {questions.map((question) => {
        const label =
          question.isCustom && customQuestionText[question.id]
            ? customQuestionText[question.id]
            : question.label
        const fieldId = `preview-${question.id}`

        return (
          <QuestionField
            key={question.id}
            question={question}
            id={fieldId}
            label={label}
            value={values[question.id] ?? ''}
            preview
            onChange={(value) =>
              setValues((prev) => ({ ...prev, [question.id]: value }))
            }
          />
        )
      })}
    </div>
  )
}
