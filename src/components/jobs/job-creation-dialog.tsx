import { RequirementListEditor as RequirementItemsEditor } from './requirement-list-editor'
import { InputField, SelectField } from '#/components/forms/fields'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  Loader2,
  Video,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { Switch } from '#/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { cn } from '#/lib/utils'
import { JobCreationSuccessDialog } from '#/components/jobs/job-creation-success-dialog'
import { JobFormConfigDialog } from '#/components/forms/job-form-config-dialog'
import { FormQuestionBuilder } from '#/components/forms/form-question-builder'
import { FormPreview } from '#/components/forms/form-preview'
import { useCreateJob } from '#/hooks/use-create-job'
import { useParseJobDescription } from '#/hooks/use-parse-job-description'
import { useFormTemplate } from '#/hooks/use-form-template'
import { useUpsertJobFormConfig } from '#/hooks/use-job-form-config'
import {
  JOBS_QUERY_KEY_PREFIX,
  SALARY_CURRENCY_PREFIX,
  getJobApplyFormLink,
} from '#/lib/jobs-shared'
import { mergeMandatoryWithAdditional } from '#/lib/form-questions-shared'
import {
  DEFAULT_LOGISTICS,
  EXPECTED_JOINING_DATE_VALUES,
  HYBRID_WORK_ARRANGEMENT_LABELS,
  HYBRID_WORK_ARRANGEMENT_VALUES,
  LOCATION_MODE_VALUES,
  SHIFT_TIME_VALUES,
  SHIFT_TIMINGS_TYPE_VALUES,
  TRAVEL_PERCENTAGE_VALUES,
  TRAVEL_REQUIRED_VALUES,
  buildScreeningInfo,
  getJobLocationValue,
  logisticsParseContext,
  validateLogisticsForParse,
} from '#/lib/job-creation-shared'
import type { JobLogisticsFields, ServiceType } from '#/lib/job-creation-shared'
import type {
  FormQuestion,
  ParsedJobDataJson,
} from '#/integrations/supabase/types'
import type { CreateJobInput, JobWithCompanyRow } from '#/server/fn/jobs'

type SalaryCurrency = keyof typeof SALARY_CURRENCY_PREFIX
type WizardStep = 1 | 2 | 3 | 4

type JobCreationDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyName: string
  companyId: string | null
  canManageForms?: boolean
}

const EMPTY_PARSED: ParsedJobDataJson = {
  preferred_requirements: [],
  non_negotiables: [],
  role_readiness_summary: '',
  role_readiness_questions: [],
}

const STEP_TITLES: Record<WizardStep, string> = {
  1: 'Select Screening Type',
  2: 'Job Details',
  3: 'Review Requirements',
  4: 'Application Form Setup',
}

/**
 * Create-Job dialog — source-faithful 4-step wizard (amends ADR-0029):
 * screening type → job details (+ logistics) → review requirements → form config.
 * AI parse fires on 2→3. Create confirms, then optional form upsert + success dialog.
 */
export function JobCreationDialog({
  open,
  onOpenChange,
  companyName,
  companyId,
  canManageForms = false,
}: JobCreationDialogProps) {
  const queryClient = useQueryClient()
  const [step, setStep] = useState<WizardStep>(1)
  const [title, setTitle] = useState('')
  const [jobPostingLink, setJobPostingLink] = useState('')
  const [location, setLocation] = useState('')
  const [salaryRange, setSalaryRange] = useState('')
  const [salaryCurrency, setSalaryCurrency] = useState<SalaryCurrency>('USD')
  const [serviceType, setServiceType] = useState<ServiceType>('resume_only')
  const [logistics, setLogistics] =
    useState<JobLogisticsFields>(DEFAULT_LOGISTICS)
  const [jobDescription, setJobDescription] = useState('')
  const [preferred, setPreferred] = useState<string[]>([])
  const [nonNegotiables, setNonNegotiables] = useState<string[]>([])
  const [parsedJobData, setParsedJobData] =
    useState<ParsedJobDataJson>(EMPTY_PARSED)
  const [error, setError] = useState<string | null>(null)

  const [formEnabled, setFormEnabled] = useState(true)
  const [formQuestions, setFormQuestions] = useState<FormQuestion[]>([])
  const [customQuestionText, setCustomQuestionText] = useState<
    Record<string, string>
  >({})
  const [formSeeded, setFormSeeded] = useState(false)

  const [successOpen, setSuccessOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [forwardingEmail, setForwardingEmail] = useState('')
  const [formLink, setFormLink] = useState<string | null>(null)
  const [createdJobId, setCreatedJobId] = useState<string | null>(null)
  const [createdJobTitle, setCreatedJobTitle] = useState('')
  const [formConfigOpen, setFormConfigOpen] = useState(false)

  const parseMutation = useParseJobDescription()
  const createMutation = useCreateJob()
  const upsertFormConfig = useUpsertJobFormConfig(companyId)
  const { data: formTemplate } = useFormTemplate(open ? companyId : null)

  const patchLogistics = (patch: Partial<JobLogisticsFields>) => {
    setLogistics((prev) => ({ ...prev, ...patch }))
  }

  useEffect(() => {
    if (formSeeded || !formTemplate?.additionalQuestions) return
    setFormQuestions(formTemplate.additionalQuestions)
    setFormSeeded(true)
  }, [formTemplate, formSeeded])

  const reset = () => {
    setStep(1)
    setTitle('')
    setJobPostingLink('')
    setLocation('')
    setSalaryRange('')
    setSalaryCurrency('USD')
    setServiceType('resume_only')
    setLogistics(DEFAULT_LOGISTICS)
    setJobDescription('')
    setPreferred([])
    setNonNegotiables([])
    setParsedJobData(EMPTY_PARSED)
    setError(null)
    setFormEnabled(true)
    setFormQuestions([])
    setCustomQuestionText({})
    setFormSeeded(false)
  }

  const closeCreate = () => {
    onOpenChange(false)
    setTimeout(reset, 200)
  }

  const refreshFormLink = async (jobId: string) => {
    await queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY_PREFIX })
    await queryClient.refetchQueries({ queryKey: JOBS_QUERY_KEY_PREFIX })
    const jobs = queryClient.getQueriesData<JobWithCompanyRow[]>({
      queryKey: JOBS_QUERY_KEY_PREFIX,
    })
    for (const [, data] of jobs) {
      const job = data?.find((row) => row.id === jobId)
      if (!job) continue
      const link = getJobApplyFormLink(job, window.location.origin)
      if (link) {
        setFormLink(link)
        return
      }
    }
  }

  const handleParseAndAdvance = async () => {
    setError(null)
    if (!title.trim()) {
      setError('Job title is required.')
      return
    }
    if (!jobDescription.trim()) {
      setError('Paste a job description so it can be analysed.')
      return
    }
    const logisticsError = validateLogisticsForParse(serviceType, logistics)
    if (logisticsError) {
      setError(logisticsError)
      return
    }

    const locationForParse = getJobLocationValue(
      serviceType,
      logistics,
      location,
    )
    const descriptionForParse =
      serviceType === 'resume_interview'
        ? `${jobDescription.trim()}\n\n${logisticsParseContext(logistics)}`
        : jobDescription

    try {
      const result = await parseMutation.mutateAsync({
        title: title.trim(),
        location: locationForParse,
        salary: salaryRange,
        jobDescription: descriptionForParse,
        companyName,
      })
      setParsedJobData(result)
      setPreferred(
        result.preferred_requirements.length
          ? result.preferred_requirements
          : [''],
      )
      setNonNegotiables(
        result.non_negotiables.length ? result.non_negotiables : [''],
      )
      setStep(3)
    } catch {
      setPreferred([''])
      setNonNegotiables([''])
      setStep(3)
    }
  }

  const handleNext = () => {
    setError(null)
    if (step === 1) {
      setStep(2)
      return
    }
    if (step === 2) {
      void handleParseAndAdvance()
      return
    }
    if (step === 3) {
      const cleanPreferred = preferred.map((s) => s.trim()).filter(Boolean)
      const cleanNonNeg = nonNegotiables.map((s) => s.trim()).filter(Boolean)
      if (cleanPreferred.length === 0 || cleanNonNeg.length === 0) {
        setError(
          'Add at least one preferred and one non-negotiable requirement.',
        )
        return
      }
      setStep(4)
    }
  }

  const handleBack = () => {
    setError(null)
    if (step === 2) setStep(1)
    else if (step === 3) setStep(2)
    else if (step === 4) setStep(3)
  }

  const requestCreate = () => {
    setError(null)
    const cleanPreferred = preferred.map((s) => s.trim()).filter(Boolean)
    const cleanNonNeg = nonNegotiables.map((s) => s.trim()).filter(Boolean)
    if (cleanPreferred.length === 0 || cleanNonNeg.length === 0) {
      setError('Add at least one preferred and one non-negotiable requirement.')
      return
    }
    if (formEnabled && canManageForms) {
      if (formQuestions.length === 0) {
        setError(
          'Select at least one form question, or turn off the application form.',
        )
        return
      }
      const missingCustom = formQuestions.some(
        (q) =>
          q.isCustom &&
          (customQuestionText[q.id] ?? '').trim() === '' &&
          q.label.trim() === '',
      )
      if (missingCustom) {
        setError('Every custom question needs a label.')
        return
      }
    }
    setConfirmOpen(true)
  }

  const handleConfirmedSubmit = async () => {
    setError(null)
    const cleanPreferred = preferred.map((s) => s.trim()).filter(Boolean)
    const cleanNonNeg = nonNegotiables.map((s) => s.trim()).filter(Boolean)

    const formattedSalary = salaryRange
      ? `${SALARY_CURRENCY_PREFIX[salaryCurrency]}${salaryRange}`
      : ''

    const payload: CreateJobInput = {
      title: title.trim(),
      jobPostingLink: jobPostingLink.trim(),
      location: getJobLocationValue(serviceType, logistics, location),
      salaryRange: formattedSalary,
      jobDescription,
      preferredRequirements: cleanPreferred,
      nonNegotiables: cleanNonNeg,
      serviceType,
      parsedJobData: {
        ...parsedJobData,
        preferred_requirements: cleanPreferred,
        non_negotiables: cleanNonNeg,
      },
      screeningInterviewInformation: buildScreeningInfo(serviceType, logistics),
    }

    try {
      const result = await createMutation.mutateAsync(payload)
      setFormLink(null)
      setCreatedJobId(result.id)
      setCreatedJobTitle(title.trim())
      if (formEnabled && canManageForms && formQuestions.length > 0) {
        const labels: Record<string, string> = { ...customQuestionText }
        for (const q of formQuestions) {
          if (q.isCustom && (labels[q.id] ?? '').trim() === '') {
            labels[q.id] = q.label
          }
        }
        const upserted = await upsertFormConfig({
          jobId: result.id,
          isEnabled: true,
          questions: formQuestions,
          customQuestionText: labels,
        })
        const token = upserted.config.form_url_token
        if (token) {
          setFormLink(`${window.location.origin}/apply/${token}`)
        } else {
          await refreshFormLink(result.id)
        }
      }
      setConfirmOpen(false)
      setForwardingEmail(result.forwardingEmail)
      closeCreate()
      setSuccessOpen(true)
    } catch (err) {
      setConfirmOpen(false)
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to create the job. Please try again.',
      )
    }
  }

  const parsing = parseMutation.isPending
  const creating = createMutation.isPending
  const previewQuestions = mergeMandatoryWithAdditional(formQuestions)

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) closeCreate()
        }}
      >
        <DialogContent
          data-testid="job-creation-dialog"
          className="flex h-[95vh] max-h-[95vh] w-full max-w-[95vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-[95vw]"
        >
          <div className="z-10 border-b bg-background px-6 py-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-4">
                <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
                  {STEP_TITLES[step]}
                </DialogTitle>
                <div
                  className="text-sm font-medium text-muted-foreground"
                  data-testid="job-creation-step"
                >
                  Step {step} of 4
                </div>
              </div>
              <div
                className="flex gap-1.5 pt-1"
                data-testid="job-creation-progress"
                aria-hidden
              >
                {([1, 2, 3, 4] as const).map((n) => (
                  <div
                    key={n}
                    className={cn(
                      'h-1.5 flex-1 rounded-full transition-all duration-300',
                      step >= n ? 'bg-primary' : 'bg-muted',
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div
              className={cn(
                'flex-1 p-6',
                step === 4
                  ? 'flex min-h-0 flex-col overflow-hidden'
                  : 'overflow-y-auto',
              )}
            >
              {step === 1 ? (
                <ServiceTypeSelection
                  selectedType={serviceType}
                  onSelect={setServiceType}
                />
              ) : null}

              {step === 2 ? (
                <div className="flex flex-col gap-8">
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="order-1 flex flex-col gap-4 lg:col-span-5">
                      <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
                        <h3 className="mb-2 flex items-center text-sm font-semibold text-foreground/80">
                          <FileText className="mr-2 size-4" />
                          Key Details
                        </h3>

                        <InputField
                          label="Job Title *"
                          containerClassName="flex flex-col gap-2"
                          id="jc-title"
                          value={title}
                          onChange={(e) =>
                            setTitle(e.target.value.slice(0, 40))
                          }
                          placeholder="e.g., Senior Software Engineer"
                          maxLength={40}
                        />

                        <InputField
                          label="Job Code"
                          containerClassName="flex flex-col gap-2"
                          id="jc-code"
                          value={jobPostingLink}
                          onChange={(e) => setJobPostingLink(e.target.value)}
                          placeholder="ENG-2026-001"
                        />

                        {serviceType === 'resume_interview' ? (
                          <LogisticsFields
                            logistics={logistics}
                            onChange={patchLogistics}
                          />
                        ) : (
                          <InputField
                            label="Location"
                            containerClassName="flex flex-col gap-2"
                            id="jc-location"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="e.g. Bengaluru, IN"
                          />
                        )}

                        <div className="flex items-end gap-2">
                          <InputField
                            label="Yearly CTC"
                            containerClassName="flex min-w-0 flex-1 flex-col gap-2"
                            id="jc-salary"
                            inputMode="numeric"
                            value={salaryRange}
                            onChange={(e) => setSalaryRange(e.target.value)}
                            placeholder="120000"
                          />
                          <div className="flex w-20 flex-col gap-2">
                            <Label htmlFor="jc-currency" className="sr-only">
                              Currency
                            </Label>
                            <Select
                              value={salaryCurrency}
                              onValueChange={(v) =>
                                setSalaryCurrency(v as SalaryCurrency)
                              }
                            >
                              <SelectTrigger id="jc-currency" className="w-20">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="USD">$</SelectItem>
                                <SelectItem value="INR">₹</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="order-2 flex min-h-[320px] flex-col lg:col-span-7 lg:min-h-[480px]">
                      <div className="flex h-full min-h-0 flex-col gap-2">
                        <Label htmlFor="jc-jd">Job Description *</Label>
                        <Textarea
                          id="jc-jd"
                          data-testid="job-description-input"
                          value={jobDescription}
                          onChange={(e) => setJobDescription(e.target.value)}
                          placeholder="Paste the full job description here…"
                          className="min-h-[280px] flex-1 resize-none lg:min-h-[420px]"
                        />
                        <p className="text-xs text-muted-foreground">
                          This formatting will be preserved in application forms
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="grid h-full grid-cols-1 gap-6 md:grid-cols-2">
                  <RequirementListEditor
                    label="Preferred Requirements"
                    description="Nice-to-have qualifications"
                    tone="preferred"
                    items={preferred}
                    onChange={setPreferred}
                  />
                  <RequirementListEditor
                    label="Non-Negotiables"
                    description="Must-have qualifications"
                    tone="nonNegotiable"
                    items={nonNegotiables}
                    onChange={setNonNegotiables}
                  />
                </div>
              ) : null}

              {step === 4 ? (
                <div
                  className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto"
                  data-testid="job-creation-form-setup"
                >
                  {!canManageForms ? (
                    <p className="rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                      You don&apos;t have permission to customize forms. The job
                      will be created without an application form — an admin can
                      configure it later.
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between rounded-md border px-3 py-2">
                        <div>
                          <Label htmlFor="jc-form-enabled">
                            Enable application form
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Applicants can open the apply link when enabled.
                          </p>
                        </div>
                        <Switch
                          id="jc-form-enabled"
                          checked={formEnabled}
                          onCheckedChange={setFormEnabled}
                          data-testid="job-creation-form-enabled"
                        />
                      </div>
                      {formEnabled ? (
                        <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-2">
                          <FormQuestionBuilder
                            selectedQuestions={formQuestions}
                            onQuestionsChange={setFormQuestions}
                          />
                          <FormPreview questions={previewQuestions} />
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Application form disabled for this Job. You can enable
                          it later from Job details.
                        </p>
                      )}
                    </>
                  )}
                </div>
              ) : null}

              {error ? (
                <p className="mt-4 text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t bg-background px-6 py-4">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeCreate}
                  disabled={parsing || creating}
                >
                  Cancel
                </Button>
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleBack}
                    disabled={parsing || creating}
                    data-testid="job-creation-back"
                  >
                    <ArrowLeft className="size-4" />
                    Back
                  </Button>
                ) : null}
              </div>
              {step < 4 ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={parsing}
                  data-testid="job-creation-next"
                >
                  {parsing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Analyzing…
                    </>
                  ) : (
                    <>
                      Next
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={requestCreate}
                  disabled={creating}
                  data-testid="job-creation-create"
                >
                  Create Job Posting
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent data-testid="job-creation-confirm" className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Job Creation</DialogTitle>
            <DialogDescription>
              Create {title.trim()} with the selected screening process and
              application form settings. Requirements and form settings can be
              edited later from Job details.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-3 sm:justify-stretch">
            <Button
              type="button"
              variant="outline"
              className="flex-1 border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-400/40 dark:text-amber-200 dark:hover:bg-amber-900/10"
              onClick={() => setConfirmOpen(false)}
              disabled={creating}
            >
              Go Back to Editing
            </Button>
            <Button
              type="button"
              className="flex-1 bg-amber-600 text-amber-50 hover:bg-amber-700 dark:bg-amber-500 dark:text-amber-100 dark:hover:bg-amber-600"
              onClick={handleConfirmedSubmit}
              disabled={creating}
              data-testid="job-creation-confirm-submit"
            >
              {creating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Creating…
                </>
              ) : (
                'Confirm & Create Job'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <JobCreationSuccessDialog
        open={successOpen}
        onOpenChange={setSuccessOpen}
        forwardingEmail={forwardingEmail}
        formLink={formLink}
        canManageForms={canManageForms}
        onConfigureForm={
          createdJobId
            ? () => {
                setSuccessOpen(false)
                setFormConfigOpen(true)
              }
            : undefined
        }
      />
      {createdJobId ? (
        <JobFormConfigDialog
          open={formConfigOpen}
          onOpenChange={async (next) => {
            setFormConfigOpen(next)
            if (!next) {
              await refreshFormLink(createdJobId)
              setSuccessOpen(true)
            }
          }}
          companyId={companyId}
          jobId={createdJobId}
          jobTitle={createdJobTitle}
        />
      ) : null}
    </>
  )
}

function ServiceTypeSelection({
  selectedType,
  onSelect,
}: {
  selectedType: ServiceType
  onSelect: (type: ServiceType) => void
}) {
  return (
    <div className="space-y-6" data-testid="job-service-type-selection">
      <div className="text-center">
        <h3 className="mb-2 text-xl font-semibold text-foreground">
          Choose Your Screening Process
        </h3>
        <p className="text-sm text-muted-foreground">
          Select how you want to evaluate candidates for this role
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <ServiceTypeCard
          selected={selectedType === 'resume_only'}
          onSelect={() => onSelect('resume_only')}
          icon={<FileText className="size-6" />}
          title="Resume Screening Only"
          description="AI-powered resume analysis and candidate scoring"
          bullets={[
            'Automated resume parsing and evaluation',
            'Candidate ranking based on job requirements',
            'Fast initial screening process',
          ]}
        />
        <ServiceTypeCard
          selected={selectedType === 'resume_interview'}
          onSelect={() => onSelect('resume_interview')}
          icon={<Video className="size-6" />}
          title="Resume + Screening Interview"
          description="Complete evaluation with AI interviews for deeper insights"
          bullets={[
            'Everything in Resume Screening',
            'AI-powered screening interviews',
            'Comprehensive candidate assessment',
          ]}
        />
      </div>
    </div>
  )
}

function ServiceTypeCard({
  selected,
  onSelect,
  icon,
  title,
  description,
  bullets,
}: {
  selected: boolean
  onSelect: () => void
  icon: ReactNode
  title: string
  description: string
  bullets: string[]
}) {
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        'cursor-pointer gap-0 border-2 py-0 transition-all duration-300 hover:shadow-lg',
        selected
          ? 'border-primary bg-primary/10 shadow-lg'
          : 'border-border hover:border-primary/40',
      )}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-3">
            <div
              className={cn(
                'rounded-lg p-3',
                selected
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-primary',
              )}
            >
              {icon}
            </div>
            <CardTitle className="text-lg">{title}</CardTitle>
          </div>
          {selected ? (
            <div className="rounded-full bg-primary p-1 text-primary-foreground">
              <Check className="size-4" />
            </div>
          ) : null}
        </div>
        <CardDescription className="mt-3">{description}</CardDescription>
      </CardHeader>
      <CardContent className="pb-6">
        <ul className="space-y-2 text-sm text-muted-foreground">
          {bullets.map((bullet) => (
            <li key={bullet} className="flex items-start">
              <Check className="mt-0.5 mr-2 size-4 shrink-0 text-accent-foreground" />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

const LOGISTICS_SELECTS = {
  expectedJoiningDate: {
    id: 'jc-joining',
    label: 'Joining date',
    options: EXPECTED_JOINING_DATE_VALUES,
  },
  locationMode: {
    id: 'jc-location-mode',
    label: 'Location type',
    options: LOCATION_MODE_VALUES,
  },
  workArrangement: {
    id: 'jc-hybrid',
    label: 'Hybrid arrangement',
    options: HYBRID_WORK_ARRANGEMENT_VALUES,
    placeholder: 'Select arrangement',
    optionLabel: (value: string) =>
      HYBRID_WORK_ARRANGEMENT_LABELS[
        value as keyof typeof HYBRID_WORK_ARRANGEMENT_LABELS
      ],
  },
  shiftTimingsType: {
    id: 'jc-shift',
    label: 'Shift',
    options: SHIFT_TIMINGS_TYPE_VALUES,
  },
  travelRequired: {
    id: 'jc-travel',
    label: 'Travel required',
    options: TRAVEL_REQUIRED_VALUES,
  },
  shiftStartTime: {
    id: 'jc-shift-start',
    label: 'Start time',
    options: SHIFT_TIME_VALUES,
    placeholder: 'Start',
    optionLabel: formatShiftLabel,
  },
  shiftEndTime: {
    id: 'jc-shift-end',
    label: 'End time',
    options: SHIFT_TIME_VALUES,
    placeholder: 'End',
    optionLabel: formatShiftLabel,
  },
  travelPercentage: {
    id: 'jc-travel-pct',
    label: 'Travel %',
    options: TRAVEL_PERCENTAGE_VALUES,
    placeholder: 'Select travel percentage',
  },
} satisfies {
  [K in Exclude<keyof JobLogisticsFields, 'locationDetails'>]: {
    id: string
    label: string
    options: readonly JobLogisticsFields[K][]
    placeholder?: string
    optionLabel?: (value: string) => string
  }
}

function LogisticsFields({
  logistics,
  onChange,
}: {
  logistics: JobLogisticsFields
  onChange: (patch: Partial<JobLogisticsFields>) => void
}) {
  const select = (key: keyof typeof LOGISTICS_SELECTS) => (
    <SelectField
      {...LOGISTICS_SELECTS[key]}
      value={logistics[key]}
      data-testid={LOGISTICS_SELECTS[key].id}
      onValueChange={(value) => onChange({ [key]: value })}
    />
  )
  const hybrid = logistics.locationMode === 'Hybrid'
  return (
    <div
      data-testid="job-logistics-fields"
      className="flex flex-col gap-3 rounded-md border border-dashed p-3"
    >
      <p className="text-xs font-medium text-muted-foreground">Logistics</p>
      <div className="grid grid-cols-2 gap-3">
        {select('expectedJoiningDate')}
        {select('locationMode')}
      </div>
      {logistics.locationMode !== 'Remote (Anywhere)' ? (
        <div className={cn('grid gap-3', hybrid && 'grid-cols-2')}>
          <InputField
            id="jc-location-details"
            label="Location details"
            value={logistics.locationDetails}
            onChange={(e) => onChange({ locationDetails: e.target.value })}
            placeholder="City / region"
            data-testid="jc-location-details"
          />
          {hybrid ? select('workArrangement') : null}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        {select('shiftTimingsType')}
        {select('travelRequired')}
      </div>
      {logistics.shiftTimingsType === 'Custom' ? (
        <div className="grid grid-cols-2 gap-3">
          {select('shiftStartTime')}
          {select('shiftEndTime')}
        </div>
      ) : null}
      {logistics.travelRequired === 'Yes' ? select('travelPercentage') : null}
    </div>
  )
}

function formatShiftLabel(time: string): string {
  const hour = Number.parseInt(time.split(':')[0] ?? '0', 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
  return `${time} – ${displayHour} ${ampm}`
}

function RequirementListEditor({
  label,
  description,
  tone,
  items,
  onChange,
}: {
  label: string
  description: string
  tone: 'preferred' | 'nonNegotiable'
  items: string[]
  onChange: (items: string[]) => void
}) {
  return (
    <RequirementItemsEditor
      label={label}
      description={description}
      prefix={tone === 'preferred' ? 'preferred' : 'non_negotiable'}
      items={items.map((text, index) => ({
        id: String(index),
        text,
        include: true,
      }))}
      onChange={(next) => onChange(next.map((item) => item.text))}
      showInclude={false}
      numbered
      className="min-h-[360px]"
    />
  )
}
