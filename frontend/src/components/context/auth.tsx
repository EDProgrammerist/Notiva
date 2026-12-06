import { useAuth, UserButton } from '@clerk/react'
import { Link, Navigate, Outlet } from 'react-router'

export function SignInLink() {
  return <Link className="button button-outline header-action" to="/sign-in">Sign in</Link>
}

export function HeaderAuthControls() {
  const { isLoaded, isSignedIn } = useAuth()

  if (!isLoaded) {
    return <span className="header-action auth-status" role="status">Checking session…</span>
  }

  if (!isSignedIn) return <SignInLink />

  return (
    <div className="header-action header-account">
      <Link className="button button-outline" to="/app">Dashboard</Link>
      <UserButton
        appearance={{
          elements: {
            userButtonTrigger: { minWidth: '44px', minHeight: '44px', justifyContent: 'center' },
          },
        }}
      />
    </div>
  )
}

export function ProtectedRoute() {
  const { isLoaded, isSignedIn } = useAuth()

  if (!isLoaded) {
    return <main className="auth-page wrap"><p role="status">Checking session…</p></main>
  }

  if (!isSignedIn) return <Navigate to="/sign-in" replace />

  return <Outlet />
}
