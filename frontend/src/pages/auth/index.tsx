import { SignIn, SignUp, useAuth } from '@clerk/react'
import { Link, Navigate } from 'react-router'

export function AuthPage({ flow }: { flow: 'sign-in' | 'sign-up' }) {
  const { isLoaded, isSignedIn } = useAuth()

  if (isLoaded && isSignedIn) return <Navigate to="/app" replace />

  return (
    <main className="auth-page wrap">
      <Link className="auth-back" to="/">Back to Notes to Questions</Link>
      <h1>{flow === 'sign-in' ? 'Sign in to the pilot' : 'Accept your pilot invitation'}</h1>
      <p>Access is by invitation. Use the email address that received your invite.</p>
      <div className="auth-form">
        {flow === 'sign-in'
          ? <SignIn path="/sign-in" routing="path" withSignUp={false} transferable={false} fallback={<p role="status">Loading sign-in…</p>} />
          : <SignUp path="/sign-up" routing="path" fallback={<p role="status">Loading invitation…</p>} />}
      </div>
    </main>
  )
}

export function UnavailableAuthPage() {
  return (
    <main className="auth-page wrap">
      <Link className="auth-back" to="/">Back to Notes to Questions</Link>
      <h1>Pilot sign-in is unavailable</h1>
      <p>The app needs a Clerk publishable key for sign-in. You can still try the sample quiz.</p>
      <a className="button button-dark" href="/#sample">Try a sample quiz</a>
    </main>
  )
}
