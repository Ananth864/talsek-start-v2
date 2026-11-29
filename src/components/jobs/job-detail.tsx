import { RequirementListEditor } from './requirement-list-editor'
import { useEffect, useMemo, useState } from 'react'
import { Globe, Mail, MapPin, Banknote } from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Separator } from '#/components/ui/separator'
import { JobFormConfigDialog } from '#/components/forms/job-form-config-dialog'
import { useUpdateJobRequirements } from '#/hooks/use-update-job-requirements'
import {
  countIncludedRequirements,
  normalizeRequirementList,
} from '#/lib/requirements'
import { getFormConfig, jobStatusMeta } from '#/lib/jobs-shared'
import type { RequirementItemJson } from '#/integrations/supabase/types'
import type { JobWithCompanyRow } from '#/server/fn/jobs'

type JobDetailProps = {
  job?: JobWithCompanyRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId?: string | null
  canManageForms?: boolean
  /** Job-management capability (`canCreateJob`) — gates requirements edit. */
  canCreateJob?: boolean
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US')
}

function FormState({
  job,
  onConfigure,
  canManageForms,
}: {
  job: JobWithCompanyRow
  onConfigure: () => void
  canManageForms: boolean
}) {
  const formConfig = getFormConfig(job)
  const expired =
    formConfig?.expires_at && new Date(formConfig.expires_at) < new Date()
  const state = !formConfig
    ? 'Not configured'
    : !formConfig.is_enabled
      ? 'Disabled'
      : expired
        ? 'Expired'
        : 'Enabled'
  const detail = formConfig
    ? `${state} · token ${formConfig.form_url_token.slice(0, 8)}…`
    : state

  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-muted-foreground">Form Config</span>
      <div className="flex flex-col items-end gap-1">
        <span className="text-right font-medium break-words">{detail}</span>
        {canManageForms ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onConfigure}
            data-testid="configure-job-form"
          >
            {formConfig ? 'Edit form' : 'Configure form'}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon?: React.ComponentType<{ className?: string }>
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {Icon ? <Icon className="size-4" /> : null}
        {label}
      </span>
      <span className="text-right font-medium break-words">{value}</span>
    </div>
  )
}

function RequirementsEditor({
  preferred,
  nonNegotiables,
  editing,
  onPreferredChange,
  onNonNegotiablesChange,
}: {
  preferred: RequirementItemJson[]
  nonNegotiables: RequirementItemJson[]
  editing: boolean
  onPreferredChange: (next: RequirementItemJson[]) => void
  onNonNegotiablesChange: (next: RequirementItemJson[]) => void
}) {
  return (
    <div data-testid="job-requirements" className="grid gap-3 md:grid-cols-2">
      <RequirementListEditor
        label="Non-negotiables"
        prefix="non_negotiable"
        items={nonNegotiables}
        onChange={onNonNegotiablesChange}
        editing={editing}
        data-testid="job-requirements-non-negotiables"
      />
      <RequirementListEditor
        label="Preferred"
        prefix="preferred"
        items={preferred}
        onChange={onPreferredChange}
        editing={editing}
        data-testid="job-requirements-preferred"
      />
    </div>
  )
}

/**
 * Job Details modal — ports the source's `JobDetails` Dialog. Opened from the
 * job-card edit control; selecting a Job for the candidate board remains a
 * separate list click (`?jobId=`).
 */
export function JobDetail({
  job,
  open,
  onOpenChange,
  companyId = null,
  canManageForms = false,
  canCreateJob = false,
}: JobDetailProps) {
  const [formConfigOpen, setFormConfigOpen] = useState(false)
  const [isEditingRequirements, setIsEditingRequirements] = useState(false)
  const [preferredDraft, setPreferredDraft] = useState<RequirementItemJson[]>(
    [],
  )
  const [nonNegotiableDraft, setNonNegotiableDraft] = useState<
    RequirementItemJson[]
  >([])
  const [requirementsError, setRequirementsError] = useState<string | null>(
    null,
  )
  const updateRequirements = useUpdateJobRequirements()

  const preferredList = useMemo(
    () => normalizeRequirementList(job?.preferred_requirements, 'preferred'),
    [job?.preferred_requirements],
  )
  const nonNegotiableList = useMemo(
    () => normalizeRequirementList(job?.non_negotiables, 'non_negotiable'),
    [job?.non_negotiables],
  )

  useEffect(() => {
    if (!isEditingRequirements) {
      setPreferredDraft(preferredList)
      setNonNegotiableDraft(nonNegotiableList)
    }
  }, [preferredList, nonNegotiableList, isEditingRequirements])

  // Reset edit mode when the modal closes or the Job changes.
  useEffect(() => {
    if (!open) {
      setIsEditingRequirements(false)
      setRequirementsError(null)
    }
  }, [open])

  useEffect(() => {
    setIsEditingRequirements(false)
    setRequirementsError(null)
  }, [job?.id])

  const created = formatDate(job?.created_at)
  const preferredCount = countIncludedRequirements(
    isEditingRequirements ? preferredDraft : job?.preferred_requirements,
    'preferred',
  )
  const nonNegotiableCount = countIncludedRequirements(
    isEditingRequirements ? nonNegotiableDraft : job?.non_negotiables,
    'non_negotiable',
  )

  const startEditingRequirements = () => {
    setPreferredDraft(preferredList)
    setNonNegotiableDraft(nonNegotiableList)
    setRequirementsError(null)
    setIsEditingRequirements(true)
  }

  const cancelEditingRequirements = () => {
    setPreferredDraft(preferredList)
    setNonNegotiableDraft(nonNegotiableList)
    setRequirementsError(null)
    setIsEditingRequirements(false)
  }

  const saveRequirements = () => {
    if (!job) return
    setRequirementsError(null)
    const preferred = preferredDraft
      .map((req) => ({ ...req, text: req.text.trim() }))
      .filter((req) => req.text.length > 0)
    const nonNegotiables = nonNegotiableDraft
      .map((req) => ({ ...req, text: req.text.trim() }))
      .filter((req) => req.text.length > 0)

    if (!preferred.some((req) => req.include !== false)) {
      setRequirementsError('Select at least one preferred requirement to save.')
      return
    }
    if (!nonNegotiables.some((req) => req.include !== false)) {
      setRequirementsError(
        'Select at least one non-negotiable requirement to save.',
      )
      return
    }

    updateRequirements.mutate(
      {
        jobId: job.id,
        preferred,
        nonNegotiables,
      },
      {
        onSuccess: () => {
          setIsEditingRequirements(false)
          setRequirementsError(null)
        },
        onError: (err) => {
          setRequirementsError(
            err instanceof Error
              ? err.message
              : 'Failed to update requirements',
          )
        },
      },
    )
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          data-testid="job-detail"
          className="flex max-h-[90svh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
        >
          {!job ? null : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="border-b bg-muted/20 p-6 pb-4">
                <DialogHeader className="mb-3">
                  <div className="flex items-start justify-between gap-4 pr-8">
                    <div className="space-y-1">
                      <DialogTitle className="text-2xl font-bold tracking-tight">
                        {job.title}
                      </DialogTitle>
                      {job.companies.name ? (
                        <p className="text-sm text-muted-foreground">
                          {job.companies.name}
                        </p>
                      ) : null}
                    </div>
                    <Badge variant={jobStatusMeta(job.status).variant}>
                      {jobStatusMeta(job.status).label}
                    </Badge>
                  </div>
                </DialogHeader>
                <div className="flex flex-wrap gap-2">
                  {job.location ? (
                    <Badge variant="secondary" className="gap-1.5">
                      <MapPin className="size-3.5" />
                      {job.location}
                    </Badge>
                  ) : null}
                  {job.salary_range ? (
                    <Badge variant="outline" className="gap-1.5">
                      <Banknote className="size-3.5" />
                      {job.salary_range}
                    </Badge>
                  ) : null}
                  {created ? (
                    <Badge variant="secondary">Posted {created}</Badge>
                  ) : null}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-muted/10 p-6">
                <div className="mx-auto flex max-w-5xl flex-col gap-6">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-semibold tracking-tight">
                        Requirements
                      </h3>
                      {canCreateJob ? (
                        !isEditingRequirements ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={startEditingRequirements}
                            data-testid="edit-job-requirements"
                          >
                            Edit Requirements
                          </Button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={cancelEditingRequirements}
                              disabled={updateRequirements.isPending}
                              data-testid="cancel-job-requirements"
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={saveRequirements}
                              disabled={updateRequirements.isPending}
                              data-testid="save-job-requirements"
                            >
                              {updateRequirements.isPending
                                ? 'Saving…'
                                : 'Save Changes'}
                            </Button>
                          </div>
                        )
                      ) : null}
                    </div>

                    <DetailRow
                      label="Preferred requirements"
                      value={`${preferredCount} included`}
                    />
                    <DetailRow
                      label="Non-negotiables"
                      value={`${nonNegotiableCount} included`}
                    />

                    <RequirementsEditor
                      preferred={
                        isEditingRequirements ? preferredDraft : preferredList
                      }
                      nonNegotiables={
                        isEditingRequirements
                          ? nonNegotiableDraft
                          : nonNegotiableList
                      }
                      editing={isEditingRequirements}
                      onPreferredChange={setPreferredDraft}
                      onNonNegotiablesChange={setNonNegotiableDraft}
                    />

                    {requirementsError ? (
                      <p
                        className="text-sm text-destructive"
                        role="alert"
                        data-testid="job-requirements-error"
                      >
                        {requirementsError}
                      </p>
                    ) : null}
                  </div>

                  <Separator />

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">Details</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      {job.job_posting_link ? (
                        <DetailRow
                          icon={Globe}
                          label="Posting link"
                          value={
                            <a
                              href={job.job_posting_link}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {job.job_posting_link}
                            </a>
                          }
                        />
                      ) : null}
                      {job.forwarding_email ? (
                        <DetailRow
                          icon={Mail}
                          label="Forwarding email"
                          value={job.forwarding_email}
                        />
                      ) : null}
                      <FormState
                        job={job}
                        canManageForms={canManageForms}
                        onConfigure={() => setFormConfigOpen(true)}
                      />
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {job ? (
        <JobFormConfigDialog
          open={formConfigOpen}
          onOpenChange={setFormConfigOpen}
          companyId={companyId}
          jobId={job.id}
          jobTitle={job.title}
        />
      ) : null}
    </>
  )
}
