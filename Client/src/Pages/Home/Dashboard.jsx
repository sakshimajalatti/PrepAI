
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
import { useTranslation } from '../../i18n/useTranslation'

const TAB_CONFIG = {
  sessions: { icon: BookOpenCheck },
  tests: { icon: ListChecks },
  interviews: { icon: Mic },
}

const LoadMoreButton = ({ info, onLoad, label }) =>
  info?.hasMore ? (
    <div className="mt-10 flex justify-center">
      <button
        className="btn-secondary px-6"
        onClick={() => onLoad(info.nextCursor)}
      >
        {label}
      </button>
    </div>
  ) : null

const CardSkeleton = () => (
  <div className="glass-panel animate-pulse p-5" aria-hidden="true">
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
  const { t } = useTranslation()
  useDocumentTitle(t('dashboard.pageTitle'))
  const navigate = useNavigate()
  const { user } = useContext(UserContext)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = TAB_CONFIG[searchParams.get('tab')] ? searchParams.get('tab') : 'sessions'

  const tabs = {
    sessions: {
      label: t('dashboard.tabs.sessions.label'),
      noun: t('dashboard.tabs.sessions.noun'),
      icon: TAB_CONFIG.sessions.icon,
      description: t('dashboard.tabs.sessions.description'),
      createLabel: t('dashboard.tabs.sessions.createLabel'),
      emptyTitle: t('dashboard.tabs.sessions.emptyTitle'),
      emptyText: t('dashboard.tabs.sessions.emptyText'),
    },
    tests: {
      label: t('dashboard.tabs.tests.label'),
      noun: t('dashboard.tabs.tests.noun'),
      icon: TAB_CONFIG.tests.icon,
      description: t('dashboard.tabs.tests.description'),
      createLabel: t('dashboard.tabs.tests.createLabel'),
      emptyTitle: t('dashboard.tabs.tests.emptyTitle'),
      emptyText: t('dashboard.tabs.tests.emptyText'),
    },
    interviews: {
      label: t('dashboard.tabs.interviews.label'),
      noun: t('dashboard.tabs.interviews.noun'),
      icon: TAB_CONFIG.interviews.icon,
      description: t('dashboard.tabs.interviews.description'),
      createLabel: t('dashboard.tabs.interviews.createLabel'),
      emptyTitle: t('dashboard.tabs.interviews.emptyTitle'),
      emptyText: t('dashboard.tabs.interviews.emptyText'),
    },
  }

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
      toast.error(t('dashboard.loadError', { type: tabs[key].label.toLowerCase() }))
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
      toast.success(t('dashboard.deletedToast', { role: item.role }))
    } catch (err) {
      console.error(`Error deleting ${tabs[type].noun}:`, err)
      setItems(backup)
      toast.error(t('dashboard.deleteError', { role: item.role }))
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

  const tab = tabs[activeTab]
  const { items } = lists[activeTab]
  const firstName = user?.name?.split(' ')[0]

  return (
    <DashboardLayout>
      <div className="page">
        {/* Header */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#82779F]">
              {t('dashboard.eyebrow')}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-[#454451] sm:text-4xl">
              {firstName ? t('dashboard.welcomeName', { name: firstName }) : t('dashboard.welcome')}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-[#777482]">
              {t('dashboard.subtitle')}
            </p>
          </div>

          <button
            className="btn-primary w-fit shrink-0 px-5 py-2.5"
            onClick={() => setCreateModal(activeTab)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tab.createLabel}
          </button>
        </div>

        {/* Unified segmented switcher (replaces duplicate stat cards + tab bar) */}
        <div className="mt-8 flex flex-col gap-3 border-b border-[#DED8E9] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="inline-flex w-full gap-1.5 overflow-x-auto rounded-2xl border border-[#E5E0EF] bg-white/65 p-1.5 shadow-xs backdrop-blur-md sm:w-fit"
            role="tablist"
            aria-label={t('dashboard.practiceTypeAria')}
          >
            {Object.entries(tabs).map(([key, tb]) => {
              const Icon = tb.icon
              const isActive = activeTab === key
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTab(key)}
                  className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-[#62577F] text-white shadow-[0_6px_16px_-6px_rgba(98,87,127,0.5)]'
                      : 'text-[#777482] hover:bg-[#F1EDF7] hover:text-[#454451]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">{tb.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-[#EAE5F4] text-[#62577F]'
                    }`}
                  >
                    {countLabel(key)}
                  </span>
                </button>
              )
            })}
          </div>

          <p className="text-sm text-[#777482] sm:text-right">{tab.description}</p>
        </div>

        {/* Practice cards */}
        <div role="tabpanel" className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                  className="btn-primary px-5 py-2.5"
                  onClick={() => setCreateModal(activeTab)}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {tab.createLabel}
                </button>
              }
            />
          )}
        </div>

        <LoadMoreButton info={pageInfo[activeTab]} onLoad={lists[activeTab].fetch} label={t('dashboard.loadMore')} />
      </div>

      {/* Delete confirmation */}
      <ConfirmationModal
        isOpen={openDeleteAlert.open}
        title={t('dashboard.deleteTitle', { noun: tabs[openDeleteAlert.type]?.noun || '' })}
        message={t('dashboard.deleteMessage', { role: openDeleteAlert.data?.role || '' })}
        confirmLabel={t('common.delete')}
        onConfirm={deleteItem}
        onCancel={() => setOpenDeleteAlert({ open: false, data: null, type: activeTab })}
      />

      {/* Create modals */}
      <Modal isOpen={createModal === 'sessions'} onClose={() => setCreateModal(null)} hideHeader size="lg" title={tabs.sessions.createLabel}>
        <CreateSessionForm onClose={() => { setCreateModal(null); fetchAllSessions() }} />
      </Modal>
      <Modal isOpen={createModal === 'tests'} onClose={() => setCreateModal(null)} hideHeader size="lg" title={tabs.tests.createLabel}>
        <CreateMockTestForm onClose={() => { setCreateModal(null); fetchAllMockTests() }} />
      </Modal>
      <Modal isOpen={createModal === 'interviews'} onClose={() => setCreateModal(null)} hideHeader size="lg" title={tabs.interviews.createLabel}>
        <CreateMockInterviewForm onClose={() => { setCreateModal(null); fetchAllMockInterviews() }} />
      </Modal>
    </DashboardLayout>
  )
}

export default Dashboard
