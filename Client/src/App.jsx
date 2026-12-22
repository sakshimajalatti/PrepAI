import React, { Suspense, lazy } from 'react'
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { UserProvider } from "./context/UserContext"
import { LanguageProvider } from "./i18n/LanguageContext"
import ErrorBoundary from "./components/ErrorBoundary"
import ProtectedRoute from "./components/routing/ProtectedRoute"
import { PageLoader } from "./components/ui/Spinner"

/*
 * CODE SPLITTING (route-based lazy loading)
 * Each page is its own JS chunk, downloaded only when that route is visited.
 * A smaller first download means a faster first paint, which matters most on
 * mobile networks.
 */
const LandingPage = lazy(() => import("./Pages/LandingPage"));
const AuthPage = lazy(() => import("./Pages/Auth/AuthPage"));
const Dashboard = lazy(() => import("./Pages/Home/Dashboard"));
const InterviewPrep = lazy(() => import("./Pages/InterviewPrep/InterviewPrep"));
const MockTest = lazy(() => import("./Pages/MockTest/MockTest"));
const MockInterview = lazy(() => import("./Pages/MockInterview/MockInterview"));
const ResumePrep = lazy(() => import("./Pages/ResumePrep/ResumePrep"));
const MyProfile = lazy(() => import("./Pages/Profile/MyProfile"));
const AccountSettings = lazy(() => import("./Pages/Profile/AccountSettings"));
const NotFound = lazy(() => import("./Pages/NotFound"));

const App = () => {
  return (
    <LanguageProvider>
      <ErrorBoundary>
        <UserProvider>
          <Router>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<AuthPage mode="login" />} />
                <Route path="/signup" element={<AuthPage mode="signup" />} />

                {/* Logged-in area: redirects to /login (and back) when there's no session. */}
                <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/interview-prep/:sessionId" element={<ProtectedRoute><InterviewPrep /></ProtectedRoute>} />
                <Route path="/mock-test/:testId" element={<ProtectedRoute><MockTest /></ProtectedRoute>} />
                <Route path="/ai-mock-interview/:interviewId" element={<ProtectedRoute><MockInterview /></ProtectedRoute>} />
                <Route path="/resume-prep" element={<ProtectedRoute><ResumePrep /></ProtectedRoute>} />
                <Route path="/my-profile" element={<ProtectedRoute><MyProfile /></ProtectedRoute>} />
                <Route path="/account-settings" element={<ProtectedRoute><AccountSettings /></ProtectedRoute>} />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </Router>

          <Toaster
            position="top-center"
            toastOptions={{
              duration: 4000,
              style: { fontSize: "14px", borderRadius: "10px", border: "1px solid #e2e8f0" },
            }}
          />
        </UserProvider>
      </ErrorBoundary>
    </LanguageProvider>
  )
}

export default App
