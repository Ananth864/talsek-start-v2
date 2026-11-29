import { ArrowRight, Copy, Loader, Users } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { InputField, TextareaField } from '#/components/forms/fields'
import { cn } from '#/lib/utils'

const VARIABLES = [
  { key: '{{candidate_name}}', label: 'Name' },
  { key: '{{candidate_email}}', label: 'Email' },
  { key: '{{job_title}}', label: 'Job Title' },
  { key: '{{current_role}}', label: 'Current Role' },
]
const INTERVIEW_VARIABLE = {
  key: '{{interview_link}}',
  label: 'Interview Link',
}

type ShortlistDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentStage?: string
  nextStage?: string
  messageSubject: string
  messageBody: string
  onSubjectChange: (subject: string) => void
  onBodyChange: (body: string) => void
  onConfirm: () => void
  isLoading: boolean
  requireInterviewLink?: boolean
} & (
  | { candidateName: string; candidateCount?: never }
  | { candidateCount: number; candidateName?: never }
)

/** One Reachout editor for board, cross-Job, and bulk Shortlist. */
export function ShortlistDialog({
  open,
  onOpenChange,
  candidateName,
  candidateCount,
  currentStage,
  nextStage,
  messageSubject,
  messageBody,
  onSubjectChange,
  onBodyChange,
  onConfirm,
  isLoading,
  requireInterviewLink = false,
}: ShortlistDialogProps) {
  const bulk = candidateCount !== undefined
  const testPrefix = bulk ? 'bulk-shortlist' : 'candidate-shortlist'
  const fieldPrefix = bulk ? 'bulk-shortlist' : 'shortlist'
  const countLabel = `${candidateCount} Candidate${candidateCount === 1 ? '' : 's'}`
  const missingLink =
    requireInterviewLink && !messageBody.includes(INTERVIEW_VARIABLE.key)
  const variables = requireInterviewLink
    ? [...VARIABLES, INTERVIEW_VARIABLE]
    : VARIABLES

  const copyVariable = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key)
    } catch {
      /* Clipboard may be unavailable. */
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] max-w-3xl overflow-y-auto"
        data-testid={`${testPrefix}-dialog`}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            {bulk ? `Bulk Shortlist ${countLabel}` : 'Shortlist Candidate'}
          </DialogTitle>
          <DialogDescription>
            Review and send the Reachout message to{' '}
            {bulk ? 'all selected candidates' : candidateName}
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-primary">
          <div className="flex items-center justify-center gap-3 text-sm font-medium">
            <span className="font-semibold">
              {currentStage || 'Current Stage'}
            </span>
            <ArrowRight className="size-4" />
            <span className="font-semibold text-emerald-600 dark:text-emerald-300">
              {nextStage || 'Next Stage'}
            </span>
          </div>
          <p className="mt-2 text-center text-xs">
            {bulk
              ? `All ${candidateCount} candidate${candidateCount === 1 ? '' : 's'} will`
              : 'This candidate will'}{' '}
            be moved to the next hiring stage
          </p>
        </div>
        <div className="space-y-4" aria-busy={isLoading}>
          <InputField
            label="Email Subject"
            id={`${fieldPrefix}-subject`}
            data-testid={`${fieldPrefix}-subject`}
            value={messageSubject}
            onChange={(e) => onSubjectChange(e.target.value)}
            placeholder="Enter email subject…"
            disabled={isLoading}
          />
          <TextareaField
            label="Email Message"
            id={`${fieldPrefix}-body`}
            data-testid={`${fieldPrefix}-body`}
            value={messageBody}
            onChange={(e) => onBodyChange(e.target.value)}
            disabled={isLoading}
            placeholder="Enter your message…"
            aria-invalid={missingLink}
            className={cn(
              'min-h-[220px] font-mono text-sm',
              missingLink &&
                'border-destructive focus-visible:ring-destructive',
            )}
            feedback={
              <>
                <p
                  className={
                    missingLink
                      ? 'text-xs font-semibold text-destructive'
                      : 'text-xs text-muted-foreground'
                  }
                >
                  {missingLink
                    ? 'Interview template must include {{interview_link}} placeholder'
                    : bulk
                      ? 'Click to copy variables to clipboard. Placeholders are personalized per candidate when sent.'
                      : 'Click to copy variables to clipboard'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {variables.map((variable) => (
                    <Button
                      key={variable.key}
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn(
                        'h-7 gap-1 px-2 text-xs',
                        variable === INTERVIEW_VARIABLE &&
                          'border-emerald-500 text-emerald-600',
                      )}
                      disabled={isLoading}
                      onClick={() => void copyVariable(variable.key)}
                    >
                      <Copy className="size-3" />
                      {variable.label}
                    </Button>
                  ))}
                </div>
              </>
            }
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={
              isLoading ||
              !messageSubject.trim() ||
              !messageBody.trim() ||
              missingLink
            }
            data-testid={`${testPrefix}-confirm`}
          >
            {isLoading ? (
              <>
                <Loader className="mr-2 size-4 animate-spin" />
                Sending…
              </>
            ) : bulk ? (
              `Shortlist ${countLabel}`
            ) : (
              'Send Reachout'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
