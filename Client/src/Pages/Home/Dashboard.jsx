
import React, { useContext, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { BookOpenCheck, ListChecks, Mic, Plus } from 'lucide-react'
import DashboardLayout from '../../components/Layouts/DashboardLayout'
import axiosInstance from '../../utils/axiosInstance'
import { API_PATHS } from '../../utils/apiPath'
import { formatDate } from '../../utils/helper'
import { UserContext } from '../../context/user-context'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import SummaryCard from '../../components/Cards/SummaryCard'
import MockTestSummaryCard from '../../components/Cards/MockTestSummaryCard'
import MockInterviewSummaryCard from '../../components/Cards/MockInterviewSummaryCard'
import ConfirmationModal from '../../components/Cards/ConfirmationModal'
import EmptyState from '../../components/ui/EmptyState'
import CreateSessionForm from './CreateSessionForm'
import CreateMockTestForm from './CreateMockTestForm'
import CreateMockInterviewForm from './CreateMockInterviewForm'
import Modal from '../../components/Modal'
import { CARD_BG } from '../../utils/data'

const TABS = {
  sessions: {
    label: 'Q&A sessions',
    noun: 'session',
    icon: BookOpenCheck,
    description: 'Role-specific interview questions with model answers and AI explanations.',
    createLabel: 'New session',
    emptyTitle: 'No sessions yet',
    emptyText: 'Create a session for a role and get 10 tailored interview questions with answers.',
  },
  tests: {
    label: 'Mock tests',
    noun: 'mock test',
    icon: ListChecks,
    description: 'Multiple-choice tests with instant scoring and an explanation for every answer.',
    createLabel: 'New mock test',
    emptyTitle: 'No mock tests yet',
    emptyText: 'Generate a 10-question MCQ test on your topics and see where you stand.',
  },
  interviews: {
    label: 'AI interviews',
    noun: 'AI mock interview',
    icon: Mic,
    description: 'Voice interviews: the AI asks, you answer out loud, and you get detailed feedback.',
    createLabel: 'New AI interview',
    emptyTitle: 'No AI interviews yet',
    emptyText: 'Practise speaking your answers in a realistic, one-question-at-a-time interview.',
  },
}

const LoadMoreButton = ({ info, onLoad }) =>
  info?.hasMore ? (
    <div className="mt-8 flex justify-center">
      <button
        className="rounded-xl border border-[#DCD5EA] bg-white px-5 py-2.5 text-sm font-semibold text-[#62577F] shadow-sm transition hover:bg-[#F0ECF7]"
        onClick={() => onLoad(info.nextCursor)}
      >
        Load more
      </button>
    </div>
  ) : null

const CardSkeleton = () => (
  <div className="animate-pulse rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm" aria-hidden="true">
    <div className="flex gap-4">
      <div className="h-12 w-12 rounded-xl bg-[#EAE5F4]" />
      <div className="flex-1 space-y-2 py-1">
        <div className="h-4 w-2/3 rounded bg-[#EAE5F4]" />
        <div className="h-3 w-1/2 rounded bg-[#F2EFF7]" />
      </div>
    </div>
    <div className="mt-5 flex gap-2">
      <div className="h-5 w-16 rounded-full bg-[#F2EFF7]" />
      <div className="h-5 w-14 rounded-full bg-[#F2EFF7]" />
    </div>
    <div className="mt-4 h-3 w-full rounded bg-[#F2EFF7]" />
  </div>
)

const Dashboard = () => {
  useDocumentTitle('Dashboard')
  const navigate = useNavigate()
  const { user } = useContext(UserContext)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = TABS[searchParams.get('tab')] ? searchParams.get('tab') : 'sessions'

  const [sessions, setSessions] = useState([])
  const [mockTests, setMockTests] = useState([])
  const [mockInterviews, setMockInterviews] = useState([])
  const [loading, setLoading] = useState({ sessions: true, tests: true, interviews: true })
  const [createModal, setCreateModal] = useState(null)
  const [openDeleteAlert, setOpenDeleteAlert] = useState({ open: false, data: null, type: 'sessions' })

  const [pageInfo, setPageInfo] = useState({ sessions: null, tests: null, interviews: null })

  const fetchPage = async ({ url, key, field, setItems, cursor }) => {
    try {
      const response = await axiosInstance.get(url, { params: cursor ? { cursor } : {} })
      const items = response.data?.[field] || []
      setItems((prev) => (cursor ? [...prev, ...items] : items))
      setPageInfo((prev) => ({ ...prev, [key]: response.data?.pageInfo || null }))
    } catch (err) {
      console.error(`Error fetching ${key}`, err)
      if (!cursor) setItems([])
      toast.error(`Couldn't load your ${TABS[key].label.toLowerCase()}. Please refresh.`)
    } finally {
      setLoading((prev) => ({ ...prev, [key]: false }))
    }
  }

  const fetchAllSessions = (cursor) =>
    fetchPage({ url: API_PATHS.SESSION.GET_ALL, key: 'sessions', field: 'sessions', setItems: setSessions, cursor })

  const fetchAllMockTests = (cursor) =>
    fetchPage({ url: API_PATHS.MOCK_TEST.GET_ALL, key: 'tests', field: 'tests', setItems: setMockTests, cursor })

  const fetchAllMockInterviews = (cursor) =>
    fetchPage({ url: API_PATHS.MOCK_INTERVIEW.GET_ALL, key: 'interviews', field: 'interviews', setItems: setMockInterviews, cursor })

  const lists = {
    sessions: { items: sessions, setItems: setSessions, fetch: fetchAllSessions, deleteUrl: API_PATHS.SESSION.DELETE },
    tests: { items: mockTests, setItems: setMockTests, fetch: fetchAllMockTests, deleteUrl: API_PATHS.MOCK_TEST.DELETE },
    interviews: { items: mockInterviews, setItems: setMockInterviews, fetch: fetchAllMockInterviews, deleteUrl: API_PATHS.MOCK_INTERVIEW.DELETE },
  }

  const deleteItem = async () => {
    const { data: item, type } = openDeleteAlert
    if (!item) return
    const { items, setItems, deleteUrl } = lists[type]
    const backup = [...items]

    setItems((current) => current.filter((x) => x._id !== item._id))
    setOpenDeleteAlert({ open: false, data: null, type })

    try {
      await axiosInstance.delete(`${deleteUrl}/${item._id}`)
      toast.success(`Deleted "${item.role}"`)
    } catch (err) {
      console.error(`Error deleting ${TABS[type].noun}:`, err)
      setItems(backup)
      toast.error(`Failed to delete "${item.role}". Please try again.`)
    }
  }

  useEffect(() => {
    fetchAllSessions()
    fetchAllMockTests()
    fetchAllMockInterviews()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setTab = (tab) => setSearchParams(tab === 'sessions' ? {} : { tab }, { replace: true })

  const countLabel = (key) => {
    const n = lists[key].items.length
    return loading[key] ? '–' : `${n}${pageInfo[key]?.hasMore ? '+' : ''}`
  }

  const renderCard = (data, index) => {
    const common = {
      colors: CARD_BG[index % CARD_BG.length],
      role: data?.role || 'Untitled',
      topicsToFocus: data?.topicsToFocus || '',
      experience: data?.experience ?? '',
      lastUpdated: formatDate(data?.updatedAt),
      onDelete: () => setOpenDeleteAlert({ open: true, data, type: activeTab }),
    }

    if (activeTab === 'sessions') {
      return (
        <SummaryCard
          {...common}
          questions={data?.questionCount ?? data?.questions?.length ?? 0}
          description={data?.description || ''}
          onSelect={() => navigate(`/interview-prep/${data?._id}`)}
        />
      )
    }

    if (activeTab === 'tests') {
      return (
        <MockTestSummaryCard
          {...common}
          questionCount={data?.questionCount ?? data?.questions?.length ?? 0}
          note={data?.note || ''}
          onSelect={() => navigate(`/mock-test/${data?._id}`)}
        />
      )
    }

    return (
      <MockInterviewSummaryCard
        {...common}
        questionCount={data?.questionCount ?? data?.questions?.length ?? 0}
        note={data?.note || ''}
        status={data?.status || 'in-progress'}
        onSelect={() => navigate(`/ai-mock-interview/${data?._id}`)}
      />
    )
  }

  const tab = TABS[activeTab]
  const { items } = lists[activeTab]
  const firstName = user?.name?.split(' ')[0]

  return (
    <DashboardLayout>
      <div className="page">
        {/* Header */}
        <div className="flex flex-col gap-1">
          <p className="mb-1 text-sm font-semibold uppercase tracking-wider text-[#82779F]">
            Your workspace
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#454451] sm:text-3xl">
            Welcome back{firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="text-sm text-[#777482]">
            Pick up where you left off, or start a new practice round.
          </p>
        </div>

        {/* Overview cards */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          {Object.entries(TABS).map(([key, t]) => {
            const Icon = t.icon
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`group flex items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  activeTab === key
                    ? 'border-[#B9ADD6] ring-2 ring-[#E5DFF0]'
                    : 'border-[#E5E0EF] hover:border-[#C9BEDF]'
                }`}
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  activeTab === key
                    ? 'bg-[#EAE5F4] text-[#62577F]'
                    : 'bg-[#F4F1FA] text-[#82779F] group-hover:bg-[#EAE5F4]'
                }`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-2xl font-bold text-[#454451]">
                    {countLabel(key)}
                  </span>
                  <span className="block text-sm text-[#777482]">{t.label}</span>
                </span>
              </button>
            )
          })}
        </div>

        {/* Tabs and create button */}
        <div className="mt-9 flex flex-col gap-4 border-b border-[#DED8E9] sm:flex-row sm:items-end sm:justify-between">
          <nav className="-mb-px flex gap-6 overflow-x-auto" role="tablist" aria-label="Practice type">
            {Object.entries(TABS).map(([key, t]) => (
              <button
                key={key}
                role="tab"
                aria-selected={activeTab === key}
                onClick={() => setTab(key)}
                className={`whitespace-nowrap border-b-2 pb-3 text-sm font-semibold transition-colors ${
                  activeTab === key
                    ? 'border-[#82779F] text-[#62577F]'
                    : 'border-transparent text-[#898594] hover:border-[#C9BEDF] hover:text-[#454451]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <button
            className="mb-3 flex w-fit items-center gap-2 rounded-xl bg-[#454451] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#625D75] hover:shadow-md"
            onClick={() => setCreateModal(activeTab)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tab.createLabel}
          </button>
        </div>

        <p className="mt-4 text-sm text-[#777482]">{tab.description}</p>

        {/* Practice cards */}
        <div role="tabpanel" className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading[activeTab] ? (
            [0, 1, 2].map((i) => <CardSkeleton key={i} />)
          ) : items.length > 0 ? (
            items.map((data, index) => (
              <motion.div
                key={data._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(index, 8) * 0.03 }}
              >
                {renderCard(data, index)}
              </motion.div>
            ))
          ) : (
            <EmptyState
              icon={tab.icon}
              title={tab.emptyTitle}
              description={tab.emptyText}
              action={
                <button
                  className="flex items-center gap-2 rounded-xl bg-[#454451] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#625D75]"
                  onClick={() => setCreateModal(activeTab)}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {tab.createLabel}
                </button>
              }
            />
          )}
        </div>

        <LoadMoreButton info={pageInfo[activeTab]} onLoad={lists[activeTab].fetch} />
      </div>

      {/* Delete confirmation */}
      <ConfirmationModal
        isOpen={openDeleteAlert.open}
        title={`Delete ${TABS[openDeleteAlert.type]?.noun}?`}
        message={`"${openDeleteAlert.data?.role}" and all of its content will be permanently deleted. This can't be undone.`}
        confirmLabel="Delete"
        onConfirm={deleteItem}
        onCancel={() => setOpenDeleteAlert({ open: false, data: null, type: activeTab })}
      />

      {/* Create modals */}
      <Modal isOpen={createModal === 'sessions'} onClose={() => setCreateModal(null)} hideHeader size="lg" title="New session">
        <CreateSessionForm onClose={() => { setCreateModal(null); fetchAllSessions() }} />
      </Modal>
      <Modal isOpen={createModal === 'tests'} onClose={() => setCreateModal(null)} hideHeader size="lg" title="New mock test">
        <CreateMockTestForm onClose={() => { setCreateModal(null); fetchAllMockTests() }} />
      </Modal>
      <Modal isOpen={createModal === 'interviews'} onClose={() => setCreateModal(null)} hideHeader size="lg" title="New AI interview">
        <CreateMockInterviewForm onClose={() => { setCreateModal(null); fetchAllMockInterviews() }} />
      </Modal>
    </DashboardLayout>
  )
}

export default Dashboard
