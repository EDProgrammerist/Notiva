import { UserButton } from '@clerk/react'
import { Link, Outlet } from 'react-router'

export function StudyLayout() {
  return (
    <div className="wrap">
      <header className="dashboard-header">
        <Link className="auth-back" to="/app">Study dashboard</Link>
        <UserButton />
      </header>
      <main className="study-main">
        <Outlet />
      </main>
    </div>
  )
}
