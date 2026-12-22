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

/*
 * The three kinds of practice, described ONCE. Tabs, buttons, empty states and
 * delete messages are all generated from this table instead of copy-pasted.
 */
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

// Defined OUTSIDE Dashboard: a component declared inside another component is
// re-created on every render, which remounts it and loses its state.
const LoadMoreButton = ({ info, onLoad }) =>
  info?.hasMore ? (
    <div className="mt-8 flex justify-center">
      <button className="btn-secondary" onClick={() => onLoad(info.nextCursor)}>
        Load more
      </button>
    </div>
  ) : null

const CardSkeleton = () => (
  <div className="card animate-pulse p-5" aria-hidden="true">
    <div className="flex gap-4">
      <div className="h-12 w-12 rounded-lg bg-slate-200" />
      <div className="flex-1 space-y-2 py-1">
        <div className="h-4 w-2/3 rounded bg-slate-200" />
        <div className="h-3 w-1/2 rounded bg-slate-100" />
      </div>
    </div>
    <div className="mt-5 flex gap-2">
      <div className="h-5 w-16 rounded-full bg-slate-100" />
      <div className="h-5 w-14 rounded-full bg-slate-100" />
    </div>
    <div className="mt-4 h-3 w-full rounded bg-slate-100" />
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
  const [createModal, setCreateModal] = useState(null) // 'sessions' | 'tests' | 'interviews' | null
  const [openDeleteAlert, setOpenDeleteAlert] = useState({ open: false, data: null, type: 'sessions' })

  // Cursor pagination: the API returns 12 items + pageInfo { hasMore, nextCursor }.
  // "Load more" sends nextCursor back to get the next (older) 12 and APPENDS them.
  const [pageInfo, setPageInfo] = useState({ sessions: null, tests: null, interviews: null })

  // One generic loader for all three lists (avoids three copies of the same code).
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

  /*
   * OPTIMISTIC DELETE: remove the card immediately (the UI feels instant), call
   * the API in the background, and put the card back if the call fails.
   */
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
    // Load once on mount; the fetchers are recreated each render but do the same thing.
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back{firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="text-sm text-slate-500">Pick up where you left off, or start a new practice round.</p>
        </div>

        {/* Overview: one tile per practice type, doubles as a shortcut to its tab */}
        <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
          {Object.entries(TABS).map(([key, t]) => {
            const Icon = t.icon
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`card flex flex-col items-start gap-2 p-3 text-left transition-colors sm:flex-row sm:items-center sm:gap-4 sm:p-4 ${
                  activeTab === key ? 'border-brand-300 ring-1 ring-brand-200' : 'hover:border-slate-300'
                }`}
              >
                <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 sm:flex">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-xl font-bold text-slate-900 sm:text-2xl">{countLabel(key)}</span>
                  <span className="block text-xs text-slate-500 sm:text-sm">{t.label}</span>
                </span>
              </button>
            )
          })}
        </div>

        {/* Tabs */}
        <div className="mt-8 flex flex-col gap-4 border-b border-slate-200 sm:flex-row sm:items-end sm:justify-between">
          <nav className="-mb-px flex gap-6 overflow-x-auto" role="tablist" aria-label="Practice type">
            {Object.entries(TABS).map(([key, t]) => (
              <button
                key={key}
                role="tab"
                aria-selected={activeTab === key}
                onClick={() => setTab(key)}
                className={`whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition-colors ${
                  activeTab === key
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <button className="btn-primary mb-3 w-fit" onClick={() => setCreateModal(activeTab)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tab.createLabel}
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-500">{tab.description}</p>

        {/* List */}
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
                <button className="btn-primary" onClick={() => setCreateModal(activeTab)}>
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
