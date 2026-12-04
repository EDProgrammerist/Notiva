import { ClerkProvider } from '@clerk/react'
import { shadcn } from '@clerk/ui/themes'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { HeaderAuthControls, ProtectedRoute, SignInLink } from '@/components/context/auth'
import { DashboardPage } from '@/pages/app/dashboard'
import { StudyLayout } from '@/pages/app/layout'
import { NotePage, UploadNotesPage } from '@/pages/app/notes'
import { QuizPage, QuizResultsPage } from '@/pages/app/quiz'
import { AuthPage, UnavailableAuthPage } from '@/pages/auth'
import { LandingPage } from '@/pages/landing'

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim()

export function App() {
  return (
    <BrowserRouter>
      {publishableKey ? (
        <ClerkProvider
          publishableKey={publishableKey}
          appearance={{ theme: shadcn }}
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/app"
          signUpFallbackRedirectUrl="/app"
          afterSignOutUrl="/"
        >
          <Routes>
            <Route path="/" element={<LandingPage authControls={<HeaderAuthControls />} />} />
            <Route path="/sign-in/*" element={<AuthPage flow="sign-in" />} />
            <Route path="/sign-up/*" element={<AuthPage flow="sign-up" />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<StudyLayout />}>
                <Route path="/app" element={<DashboardPage />} />
                <Route path="/notes/new" element={<UploadNotesPage />} />
                <Route path="/notes/:id" element={<NotePage />} />
                <Route path="/quiz/:id" element={<QuizPage />} />
                <Route path="/quiz/:id/results" element={<QuizResultsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ClerkProvider>
      ) : (
        <Routes>
          <Route path="/" element={<LandingPage authControls={<SignInLink />} />} />
          <Route path="/sign-in/*" element={<UnavailableAuthPage />} />
          <Route path="/sign-up/*" element={<UnavailableAuthPage />} />
          <Route path="/app" element={<Navigate to="/sign-in" replace />} />
          <Route path="/notes/*" element={<Navigate to="/sign-in" replace />} />
          <Route path="/quiz/*" element={<Navigate to="/sign-in" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </BrowserRouter>
  )
}
