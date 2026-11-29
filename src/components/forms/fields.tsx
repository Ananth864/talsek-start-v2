import type { ComponentProps, ReactNode } from 'react'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { Textarea } from '#/components/ui/textarea'
import { cn } from '#/lib/utils'

type FieldProps = {
  id: string
  label: ReactNode
  description?: ReactNode
  containerClassName?: string
  labelClassName?: string
  feedback?: ReactNode
}

function Field({
  id,
  label,
  description,
  containerClassName,
  labelClassName,
  feedback,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className={containerClassName ?? 'space-y-2'}>
      <Label htmlFor={id} className={labelClassName}>
        {label}
      </Label>
      {children}
      {description ? (
        <p className="text-xs text-muted-foreground">{description}</p>
      ) : null}
      {feedback}
    </div>
  )
}

export function InputField({
  label,
  description,
  containerClassName,
  labelClassName,
  feedback,
  ...input
}: FieldProps & ComponentProps<typeof Input>) {
  return (
    <Field
      id={input.id}
      label={label}
      description={description}
      containerClassName={containerClassName}
      labelClassName={labelClassName}
      feedback={feedback}
    >
      <Input {...input} />
    </Field>
  )
}

export function TextareaField({
  label,
  description,
  containerClassName,
  labelClassName,
  feedback,
  ...input
}: FieldProps & ComponentProps<typeof Textarea>) {
  return (
    <Field
      id={input.id}
      label={label}
      description={description}
      containerClassName={containerClassName}
      labelClassName={labelClassName}
      feedback={feedback}
    >
      <Textarea {...input} />
    </Field>
  )
}

type SelectFieldProps<T extends string> = FieldProps & {
  options: readonly T[]
  value?: string
  onValueChange: (value: T) => void
  optionLabel?: (value: T) => ReactNode
  placeholder?: string
  disabled?: boolean
  className?: string
  'data-testid'?: string
}

export function SelectField<T extends string>({
  options,
  value,
  onValueChange,
  optionLabel,
  placeholder,
  disabled,
  className,
  'data-testid': testId,
  ...field
}: SelectFieldProps<T>) {
  return (
    <Field {...field}>
      <Select
        value={value ?? ''}
        disabled={disabled}
        onValueChange={(next) => {
          const option = options.find((item) => item === next)
          if (option !== undefined) onValueChange(option)
        }}
      >
        <SelectTrigger
          id={field.id}
          data-testid={testId}
          className={cn('w-full', className)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {optionLabel ? optionLabel(option) : option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
