import React from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import axiosInstance from '../../utils/axiosInstance'
import { UserContext } from '../../context/user-context'
import ResumePrep from './ResumePrep'

const reply = (config, status, data = {}) =>
  Promise.resolve({ status, data, headers: {}, config, statusText: String(status) })

const sampleResume = {
  _id: 'r1',
  originalFilename: 'jane-resume.pdf',
  mimeType: 'application/pdf',
  fileSize: 42000,
  updatedAt: '2026-12-10T00:00:00Z',
  parsedData: {
    name: 'Jane Doe',
    summary: 'Full stack engineer with React and Node experience.',
    technicalSkills: ['React', 'Node.js'],
    tools: ['Git'],
    softSkills: ['Communication'],
    certifications: [],
    education: [{ degree: 'B.S. CS', institution: 'Tech University', year: '2024' }],
    experience: [
      { title: 'Software Engineer', company: 'Acme', duration: '2024-Present', highlights: ['Built APIs'] },
    ],
    projects: [
      { name: 'TaskFlow', description: 'Kanban app', technologies: ['React', 'MongoDB'] },
    ],
  },
  jobPreference: {
    role: 'Full Stack Developer',
    experienceLevel: '0-2 years',
    recommendedSkills: [
      { name: 'React', category: 'technical', importance: 'essential', reason: 'Frontend' },
      { name: 'Docker', category: 'tool', importance: 'important', reason: 'Containers' },
    ],
    selectedSkills: ['React', 'Docker'],
    updatedAt: '2026-12-10T00:00:00Z',
  },
  skillGapAnalysis: {
    targetRole: 'Full Stack Developer',
    matchPercentage: 65,
    summary: 'Strong base, add Docker experience.',
    matchedSkills: [{ skill: 'React', category: 'technical', evidence: 'Used in TaskFlow', suggestion: 'Keep sharp' }],
    needsImprovementSkills: [],
    missingSkills: [{ skill: 'Docker', category: 'tool', evidence: 'Not found', suggestion: 'Learn Dockerfile basics' }],
    suggestions: [
      { title: 'Containerize TaskFlow', description: 'Add Docker support.', priority: 'high', relatedSkills: ['Docker'] },
    ],
    analyzedAt: '2026-12-10T00:00:00Z',
  },
  personalizedPrep: {
    targetRole: 'Full Stack Developer',
    experienceLevel: '0-2 years',
    summary: 'Tailored prep plan.',
    questions: [
      {
        question: 'Explain your TaskFlow architecture.',
        answer: 'Use a layered design.',
        category: 'project_experience',
        difficulty: 'intermediate',
        focusTag: 'Project: TaskFlow',
        rationale: 'From your resume',
      },
      {
        question: 'What is a multi-stage Docker build?',
        answer: 'Separates build and runtime stages.',
        category: 'skill_gap',
        difficulty: 'advanced',
        focusTag: 'Docker',
        rationale: 'Targets missing skill',
      },
    ],
    generatedAt: '2026-12-10T00:00:00Z',
  },
}

let originalAdapter
let currentResume

beforeEach(() => {
  originalAdapter = axiosInstance.defaults.adapter
  currentResume = sampleResume
  axiosInstance.defaults.adapter = (config) => {
    if (config.url.includes('/resumes/me')) {
      return reply(config, 200, { success: true, resume: currentResume })
    }
    if (config.url.includes('/resumes/recommend-skills')) {
      return reply(config, 200, {
        success: true,
        role: 'Backend Developer',
        summary: 'Core backend skills.',
        recommendedSkills: [
          { name: 'PostgreSQL', category: 'technical', importance: 'essential', reason: 'Relational DB' },
        ],
        selectedSkills: ['PostgreSQL'],
      })
    }
    if (config.url.includes('/resumes/job-preference')) {
      return reply(config, 200, { success: true, saved: true })
    }
    return reply(config, 200, { success: true })
  }
})

afterEach(() => {
  axiosInstance.defaults.adapter = originalAdapter
})

const renderPage = (initialEntry = '/resume-prep') =>
  render(
    <UserContext.Provider
      value={{ user: { name: 'Jane Doe' }, loading: false, updateUser: () => {}, clearUser: () => {} }}
    >
      <MemoryRouter initialEntries={[initialEntry]}>
        <ResumePrep />
      </MemoryRouter>
    </UserContext.Provider>
  )

describe('ResumePrep', () => {
  it('displays extracted resume information cleanly', async () => {
    renderPage()
    expect(await screen.findByText('jane-resume.pdf')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Jane Doe' })).toBeInTheDocument()
    expect(screen.getByText('TaskFlow')).toBeInTheDocument()
    expect(screen.getByText('Tech University')).toBeInTheDocument()
  })

  it('shows skill gap match percentage and categorized skills', async () => {
    renderPage('/resume-prep?step=gap')
    expect(await screen.findByText('65%')).toBeInTheDocument()
    expect(screen.getByText('Present in Resume')).toBeInTheDocument()
    expect(screen.getByText('Needs Improvement')).toBeInTheDocument()
    expect(screen.getByText('Missing Skills')).toBeInTheDocument()
    expect(screen.getByText('Containerize TaskFlow')).toBeInTheDocument()
  })

  it('filters personalized interview questions by difficulty', async () => {
    renderPage('/resume-prep?step=prep')
    expect(await screen.findByText('Explain your TaskFlow architecture.')).toBeInTheDocument()
    expect(screen.getByText('What is a multi-stage Docker build?')).toBeInTheDocument()

    const filterGroup = screen.getByRole('group', { name: /filter by difficulty/i })
    await userEvent.click(within(filterGroup).getByRole('button', { name: 'Advanced' }))
    await waitFor(() => {
      expect(screen.queryByText('Explain your TaskFlow architecture.')).not.toBeInTheDocument()
    })
    expect(screen.getByText('What is a multi-stage Docker build?')).toBeInTheDocument()
  })

  it('shows upload empty state when no resume has been uploaded yet', async () => {
    currentResume = null
    renderPage()
    expect(await screen.findByText('Upload your resume')).toBeInTheDocument()
  })
})
