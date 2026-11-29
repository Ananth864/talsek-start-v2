import { Plus, Trash2 } from 'lucide-react'
import type { RequirementItemJson } from '#/integrations/supabase/types'
import { Button } from '#/components/ui/button'
import { Checkbox } from '#/components/ui/checkbox'
import { Textarea } from '#/components/ui/textarea'
import { cn } from '#/lib/utils'

type RequirementListEditorProps = {
  label: string
  description?: string
  items: RequirementItemJson[]
  prefix: 'preferred' | 'non_negotiable'
  onChange: (next: RequirementItemJson[]) => void
  editing?: boolean
  showInclude?: boolean
  numbered?: boolean
  className?: string
  'data-testid'?: string
}

/** Editing and creation share row operations; persisted requirement IDs stay stable. */
export function RequirementListEditor({
  label,
  description,
  items,
  prefix,
  onChange,
  editing = true,
  showInclude = true,
  numbered,
  className,
  'data-testid': testId,
}: RequirementListEditorProps) {
  const update = (id: string, patch: Partial<RequirementItemJson>) =>
    onChange(
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  const add = () => {
    const pattern = new RegExp(`^${prefix}_(\\d+)$`)
    const nextId =
      items.reduce(
        (max, item) => Math.max(max, Number(pattern.exec(item.id)?.[1] ?? 0)),
        0,
      ) + 1
    onChange([...items, { id: `${prefix}_${nextId}`, text: '', include: true }])
  }
  return (
    <div
      data-testid={testId}
      className={cn(
        'rounded-lg border border-l-4 p-3',
        prefix === 'preferred'
          ? 'border-l-primary/50'
          : 'border-l-destructive/50',
        className,
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-sm font-semibold">
            {label}{' '}
            <span className="text-xs font-normal text-muted-foreground">
              {items.length}
            </span>
          </h4>
          {description ? (
            <p className="text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {editing ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1"
            onClick={add}
            data-testid={`requirement-add-${prefix}`}
          >
            <Plus className="size-3.5" />
            Add
          </Button>
        ) : null}
      </div>
      {items.length ? (
        <ul className="flex flex-col gap-3">
          {items.map((item, index) => (
            <li
              key={item.id}
              className="flex items-start gap-2 text-sm"
              data-testid={`requirement-row-${item.id}`}
            >
              {editing ? (
                <>
                  {showInclude ? (
                    <Checkbox
                      checked={item.include !== false}
                      className="mt-2"
                      onCheckedChange={(checked) =>
                        update(item.id, { include: checked === true })
                      }
                      aria-label={`Include ${item.text || 'requirement'}`}
                      data-testid={`requirement-include-${item.id}`}
                    />
                  ) : null}
                  <Textarea
                    value={item.text}
                    rows={1}
                    className="min-h-[38px] flex-1 resize-y bg-background py-2"
                    onChange={(e) => update(item.id, { text: e.target.value })}
                    aria-label={
                      numbered ? `${label} ${index + 1}` : `${label} text`
                    }
                    data-testid={`requirement-text-${item.id}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      onChange(items.filter((row) => row.id !== item.id))
                    }
                    aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
                    data-testid={`requirement-remove-${item.id}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </>
              ) : (
                <>
                  <span
                    className={cn(
                      'mt-2 size-1.5 shrink-0 rounded-full',
                      prefix === 'preferred'
                        ? 'bg-primary/40'
                        : 'bg-destructive/40',
                    )}
                  />
                  <span
                    className={cn(
                      'min-w-0 break-words leading-relaxed text-muted-foreground',
                      item.include === false && 'line-through opacity-50',
                    )}
                  >
                    {item.text}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">None yet.</p>
      )}
    </div>
  )
}
