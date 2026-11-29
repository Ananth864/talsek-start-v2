import { createFormHook, createFormHookContexts } from '@tanstack/react-form'
import { Button } from '#/components/ui/button'
import {
  InputField,
  TextareaField as ControlledTextareaField,
} from '#/components/forms/fields'
import type { ComponentProps } from 'react'

/**
 * App-wide TanStack Form entry point (spec: populate useAppForm field kit).
 * Domain forms (#16 Reachout Templates / Form Config) use this instead of
 * ad-hoc controlled inputs.
 */
const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts()

function FieldErrors() {
  const field = useFieldContext()
  const errors = field.state.meta.errors
  if (!errors.length) return null
  return (
    <p className="text-xs text-destructive" role="alert">
      {errors
        .map((error: unknown) =>
          typeof error === 'object' && error !== null && 'message' in error
            ? String(error.message ?? error)
            : String(error),
        )
        .join(', ')}
    </p>
  )
}

type BoundFieldProps<T> = Omit<T, 'id' | 'value' | 'onChange' | 'onBlur'> & {
  id?: string
}

function TextField({
  id,
  className,
  ...props
}: BoundFieldProps<ComponentProps<typeof InputField>>) {
  const field = useFieldContext<string>()
  return (
    <InputField
      {...props}
      id={id ?? field.name}
      containerClassName={className}
      value={field.state.value}
      onBlur={field.handleBlur}
      onChange={(e) => field.handleChange(e.target.value)}
      data-testid={`field-${field.name}`}
      feedback={<FieldErrors />}
    />
  )
}

function TextareaField({
  id,
  className,
  rows = 8,
  ...props
}: BoundFieldProps<ComponentProps<typeof ControlledTextareaField>>) {
  const field = useFieldContext<string>()
  return (
    <ControlledTextareaField
      {...props}
      id={id ?? field.name}
      containerClassName={className}
      rows={rows}
      className="min-h-[200px] resize-y"
      value={field.state.value}
      onBlur={field.handleBlur}
      onChange={(e) => field.handleChange(e.target.value)}
      data-testid={`field-${field.name}`}
      feedback={<FieldErrors />}
    />
  )
}

function SubmitButton({
  label,
  idleLabel,
  disabled,
  className,
  'data-testid': testId,
}: {
  label?: string
  idleLabel?: string
  disabled?: boolean
  className?: string
  'data-testid'?: string
}) {
  const form = useFormContext()
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button
          type="submit"
          disabled={disabled || isSubmitting}
          className={className}
          data-testid={testId}
        >
          {isSubmitting ? (label ?? 'Saving…') : (idleLabel ?? label ?? 'Save')}
        </Button>
      )}
    </form.Subscribe>
  )
}

export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField,
    TextareaField,
  },
  formComponents: {
    SubmitButton,
  },
})
