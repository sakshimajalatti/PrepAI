
import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Award,
  Briefcase,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  FileText,
  FolderGit2,
  GraduationCap,
  RefreshCw,
  Trash2,
  UploadCloud,
  User,
  Wrench,
  AlertCircle,
} from 'lucide-react'
import axiosInstance from '../../../utils/axiosInstance'
import { API_PATHS } from '../../../utils/apiPath'
import { formatDate } from '../../../utils/helper'
import Modal from '../../../components/Modal'
import ConfirmationModal from '../../../components/Cards/ConfirmationModal'
import Spinner from '../../../components/ui/Spinner'

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.docx']
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

const formatFileSize = (bytes) => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const validateResumeFile = (file) => {
  if (!file) return 'Please select a file.'

  const lowerName = (file.name || '').toLowerCase()
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  const hasAllowedMime =
    !file.type ||
    ALLOWED_MIME_TYPES.includes(file.type) ||
    file.type === 'application/octet-stream'

  if (!hasAllowedExt || !hasAllowedMime) {
    return 'Only PDF (.pdf) and Word (.docx) files are supported.'
  }

  if (file.size === 0) return 'The selected file is empty.'
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'File is too large. Maximum allowed size is 5 MB.'
  }

  return null
}

const SkillTagList = ({ items, tone = 'slate' }) => {
  const tones = {
    brand: 'border-[#DCD8EB] bg-[#F0ECF7] text-[#62577F]',
    slate: 'border-[#E8E5ED] bg-[#F7F6F9] text-[#625F6B]',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  }

  if (!items || items.length === 0) {
    return (
      <p className="text-xs italic text-[#9995A3]">
        None detected in resume.
      </p>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item}
          className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium ${tones[tone] || tones.slate}`}
        >
          {item}
        </span>
      ))}
    </div>
  )
}

const SectionHeading = ({ icon, title, count }) => (
  <div className="mb-4 flex items-center gap-2.5">
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F0ECF7] text-[#82779F]">
      {React.createElement(icon, {
        className: 'h-4 w-4',
        'aria-hidden': true,
      })}
    </span>

    <h3 className="text-sm font-semibold text-[#454451]">{title}</h3>

    {count !== undefined && (
      <span className="ml-auto rounded-full bg-[#F0ECF7] px-2.5 py-1 text-xs font-semibold text-[#62577F]">
        {count}
      </span>
    )}
  </div>
)

const ResumeUploadSection = ({
  resume,
  onResumeUpdated,
  onResumeDeleted,
  onNext,
}) => {
  const fileInputRef = useRef(null)

  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewText, setPreviewText] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const uploadFile = async (file) => {
    setError('')

    const validationError = validateResumeFile(file)

    if (validationError) {
      setError(validationError)
      toast.error(validationError)
      return
    }

    const formData = new FormData()
    formData.append('resume', file)

    setUploading(true)

    try {
      const response = await axiosInstance.post(
        API_PATHS.RESUME.UPLOAD,
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      )

      const saved = response.data?.resume
      onResumeUpdated(saved)

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        setPreviewUrl('')
      }

      setPreviewText('')

      toast.success(
        resume
          ? 'Resume replaced and re-parsed successfully!'
          : 'Resume uploaded and parsed!'
      )
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Failed to upload and parse resume. Please try another file.'

      setError(message)
      toast.error(message)
    } finally {
      setUploading(false)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) uploadFile(file)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)

    if (uploading) return

    const file = e.dataTransfer.files?.[0]
    if (file) uploadFile(file)
  }

  const handleOpenPreview = async () => {
    if (!resume) return

    setShowPreview(true)
    setPreviewError('')
    setPreviewLoading(true)

    const isPdf = resume.mimeType === 'application/pdf'

    try {
      if (isPdf) {
        const res = await axiosInstance.get(
          API_PATHS.RESUME.FILE,
          { responseType: 'blob' }
        )

        if (previewUrl) URL.revokeObjectURL(previewUrl)

        const blobUrl = URL.createObjectURL(
          new Blob([res.data], { type: 'application/pdf' })
        )

        setPreviewUrl(blobUrl)
      } else {
        const res = await axiosInstance.get(
          API_PATHS.RESUME.PREVIEW_TEXT
        )

        setPreviewText(res.data?.previewText || '')
      }
    } catch (err) {
      setPreviewError(
        err.response?.data?.message ||
        'Unable to load resume preview.'
      )
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleDownload = async () => {
    if (!resume) return

    try {
      const res = await axiosInstance.get(
        `${API_PATHS.RESUME.FILE}?download=1`,
        { responseType: 'blob' }
      )

      const url = URL.createObjectURL(
        new Blob([res.data], { type: resume.mimeType })
      )

      const link = document.createElement('a')
      link.href = url

      link.download =
        resume.originalFilename ||
        (resume.mimeType === 'application/pdf'
          ? 'resume.pdf'
          : 'resume.docx')

      document.body.appendChild(link)
      link.click()
      link.remove()

      URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download resume.')
    }
  }

  const handleDelete = async () => {
    setDeleting(true)

    try {
      await axiosInstance.delete(API_PATHS.RESUME.ME)

      setConfirmDelete(false)

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        setPreviewUrl('')
      }

      setPreviewText('')
      onResumeDeleted()

      toast.success('Resume deleted.')
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to delete resume.'
      )
    } finally {
      setDeleting(false)
    }
  }

  const parsed = resume?.parsedData || {}
  const isPdf = resume?.mimeType === 'application/pdf'

  return (
    <div className="space-y-6">

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={handleFileChange}
        aria-label="Upload resume file"
      />

      {/* Upload / Replace Zone */}

      {!resume ? (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-all duration-200 ${
            dragging
              ? 'border-[#82779F] bg-[#F0ECF7] shadow-md'
              : 'border-[#DCD8EB] bg-white hover:border-[#B9B3D2] hover:bg-[#FAF9FC]'
          }`}
        >
          <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F0ECF7] text-[#82779F]">
            {uploading ? (
              <Spinner className="h-7 w-7" />
            ) : (
              <UploadCloud className="h-8 w-8" aria-hidden="true" />
            )}
          </span>

          <h2 className="text-lg font-semibold text-[#454451]">
            {uploading
              ? 'Extracting & analyzing your resume...'
              : 'Upload your resume'}
          </h2>

          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#777482]">
            {uploading
              ? 'We are reading your PDF/DOCX and extracting education, experience, projects, and skills with AI.'
              : 'Drag and drop your PDF or DOCX resume here, or browse from your device. Maximum file size 5 MB.'}
          </p>

          {!uploading && (
            <button
              type="button"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#625D75] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#514C63] hover:shadow-md"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadCloud className="h-4 w-4" />
              Choose PDF or DOCX
            </button>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-[#9995A3]">
            <span className="flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" />
              PDF / DOCX
            </span>
            <span>•</span>
            <span>Maximum 5 MB</span>
            <span>•</span>
            <span>Private upload</span>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border bg-white p-5 shadow-sm transition-all ${
            dragging
              ? 'border-[#82779F] ring-2 ring-[#EAE5F4]'
              : 'border-[#E5E0EF]'
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex min-w-0 items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F0ECF7] text-[#82779F]">
                <FileText className="h-6 w-6" />
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-[#454451]">
                    {resume.originalFilename}
                  </p>

                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Parsed
                  </span>

                  <span className="rounded-full bg-[#F0ECF7] px-2.5 py-1 text-xs font-medium text-[#62577F]">
                    {isPdf ? 'PDF' : 'DOCX'}
                  </span>
                </div>

                <p className="mt-1 text-xs text-[#9995A3]">
                  {formatFileSize(resume.fileSize)}
                  {resume.updatedAt
                    ? ` · Updated ${formatDate(resume.updatedAt)}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD8EB] px-3 py-2 text-xs font-medium text-[#62577F] transition-colors hover:bg-[#F0ECF7]"
                onClick={handleOpenPreview}
                disabled={uploading}
              >
                <Eye className="h-3.5 w-3.5" />
                Preview
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD8EB] px-3 py-2 text-xs font-medium text-[#62577F] transition-colors hover:bg-[#F0ECF7]"
                onClick={handleDownload}
                disabled={uploading}
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#625D75] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#514C63]"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {uploading ? 'Parsing...' : 'Replace'}
              </button>

              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-rose-100 p-2 text-rose-500 transition-colors hover:bg-rose-50"
                onClick={() => setConfirmDelete(true)}
                disabled={uploading || deleting}
                aria-label="Delete resume"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error banner */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

          <div className="flex-1">
            <p className="font-medium">{error}</p>
          </div>

          <button
            type="button"
            className="text-xs font-semibold underline"
            onClick={() => setError('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Extracted Structured Information */}

      {resume && (
        <div className="space-y-5">

          {/* Candidate Overview */}

          <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">

              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F0ECF7] text-[#82779F]">
                  <User className="h-5 w-5" />
                </span>

                <div>
                  <h3 className="text-base font-semibold text-[#454451]">
                    {parsed.name || 'Candidate Profile'}
                  </h3>

                  <p className="mt-1 text-sm leading-relaxed text-[#777482]">
                    {parsed.summary ||
                      'No summary extracted from this resume.'}
                  </p>
                </div>
              </div>

              {onNext && (
                <button
                  type="button"
                  className="hidden shrink-0 rounded-xl bg-[#625D75] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#514C63] sm:inline-flex"
                  onClick={onNext}
                >
                  Next: Job Role →
                </button>
              )}
            </div>
          </div>

          {/* Skills & Tools */}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm">
              <SectionHeading
                icon={Code2}
                title="Technical Skills"
                count={parsed.technicalSkills?.length || 0}
              />
              <SkillTagList items={parsed.technicalSkills} tone="brand" />
            </div>

            <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm">
              <SectionHeading
                icon={Wrench}
                title="Tools & Platforms"
                count={parsed.tools?.length || 0}
              />
              <SkillTagList items={parsed.tools} tone="slate" />
            </div>
          </div>

          {/* Experience */}

          <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm">
            <SectionHeading
              icon={Briefcase}
              title="Experience"
              count={parsed.experience?.length || 0}
            />

            {parsed.experience?.length > 0 ? (
              <div className="space-y-3">
                {parsed.experience.map((exp, idx) => (
                  <div
                    key={`${exp.company}-${exp.title}-${idx}`}
                    className="rounded-xl border border-[#EAE7F0] bg-[#FAF9FC] p-4"
                  >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                      <p className="text-sm font-semibold text-[#454451]">
                        {exp.title || 'Role'}

                        {exp.company && (
                          <span className="font-normal text-[#777482]">
                            {' · '}{exp.company}
                          </span>
                        )}
                      </p>

                      {(exp.duration || exp.location) && (
                        <p className="text-xs text-[#9995A3]">
                          {[exp.duration, exp.location]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>

                    {exp.highlights?.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#777482]">
                        {exp.highlights.map((bullet, bIdx) => (
                          <li key={bIdx}>{bullet}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs italic text-[#9995A3]">
                No work experience entries detected.
              </p>
            )}
          </div>

          {/* Projects */}

          <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm">
            <SectionHeading
              icon={FolderGit2}
              title="Projects"
              count={parsed.projects?.length || 0}
            />

            {parsed.projects?.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {parsed.projects.map((proj, idx) => (
                  <div
                    key={`${proj.name}-${idx}`}
                    className="flex flex-col rounded-xl border border-[#EAE7F0] bg-[#FAF9FC] p-4"
                  >
                    <p className="text-sm font-semibold text-[#454451]">
                      {proj.name || 'Project'}
                    </p>

                    {proj.description && (
                      <p className="mt-2 text-xs leading-relaxed text-[#777482]">
                        {proj.description}
                      </p>
                    )}

                    {proj.highlights?.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#777482]">
                        {proj.highlights.map((h, hIdx) => (
                          <li key={hIdx}>{h}</li>
                        ))}
                      </ul>
                    )}

                    {proj.technologies?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {proj.technologies.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-md bg-[#F0ECF7] px-2 py-1 text-[11px] font-medium text-[#62577F]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs italic text-[#9995A3]">
                No project entries detected.
              </p>
            )}
          </div>

          {/* Education & Certifications */}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

            <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm">
              <SectionHeading icon={GraduationCap} title="Education" />

              {parsed.education?.length > 0 ? (
                <div className="space-y-4">
                  {parsed.education.map((edu, idx) => (
                    <div
                      key={`${edu.institution}-${idx}`}
                      className="border-l-2 border-[#B9B3D2] pl-3"
                    >
                      <p className="text-sm font-semibold text-[#454451]">
                        {edu.degree || 'Degree'}
                      </p>

                      <p className="text-xs text-[#777482]">
                        {edu.institution}
                      </p>

                      <p className="mt-1 text-xs text-[#9995A3]">
                        {[edu.year, edu.gpa ? `GPA: ${edu.gpa}` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </p>

                      {edu.details && (
                        <p className="mt-1 text-xs text-[#777482]">
                          {edu.details}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs italic text-[#9995A3]">
                  No education entries detected.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm">
              <SectionHeading
                icon={Award}
                title="Certifications & Soft Skills"
              />

              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#777482]">
                    Certifications
                  </p>
                  <SkillTagList
                    items={parsed.certifications}
                    tone="emerald"
                  />
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[#777482]">
                    Soft Skills
                  </p>
                  <SkillTagList
                    items={parsed.softSkills}
                    tone="slate"
                  />
                </div>
              </div>
            </div>
          </div>

          {onNext && (
            <div className="sm:hidden">
              <button
                type="button"
                className="w-full rounded-xl bg-[#625D75] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#514C63]"
                onClick={onNext}
              >
                Next: Job Role & Skills →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Preview Modal */}

      <Modal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        title={`Preview: ${resume?.originalFilename || 'Resume'}`}
        size="xl"
      >
        <div className="p-5">
          {previewLoading ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 text-[#777482]">
              <Spinner className="h-7 w-7 text-[#82779F]" />
              <span className="text-sm">
                Loading resume preview...
              </span>
            </div>
          ) : previewError ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-center">
              <AlertCircle className="h-8 w-8 text-rose-500" />

              <p className="text-sm text-rose-700">
                {previewError}
              </p>

              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg bg-[#625D75] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#514C63]"
                onClick={handleDownload}
              >
                <Download className="h-4 w-4" />
                Download file instead
              </button>
            </div>
          ) : isPdf && previewUrl ? (
            <iframe
              src={previewUrl}
              title="Resume PDF Preview"
              className="h-[68vh] w-full rounded-xl border border-[#E5E0EF] bg-[#FAF9FC]"
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col gap-3 rounded-xl border border-[#E5E0EF] bg-[#FAF9FC] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#777482]">
                  Showing extracted text preview for Word (.docx) document.
                </p>

                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#625D75] px-3 py-2 text-xs font-medium text-white hover:bg-[#514C63]"
                  onClick={handleDownload}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .docx
                </button>
              </div>

              <pre className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#E5E0EF] bg-white p-5 font-sans text-sm leading-relaxed text-[#625F6B]">
                {previewText || 'No readable text available.'}
              </pre>
            </div>
          )}
        </div>
      </Modal>

      {/* Delete confirmation */}

      <ConfirmationModal
        isOpen={confirmDelete}
        title="Delete resume?"
        message="Your uploaded resume, extracted profile, skill gap analysis, and personalized questions will be permanently removed."
        confirmLabel={deleting ? 'Deleting...' : 'Delete'}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}

export default ResumeUploadSection
