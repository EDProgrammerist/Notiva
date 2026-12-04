import { UserButton } from '@clerk/react'
import { Link } from 'react-router'

export function DashboardPage() {
  return (
    <div className="wrap">
      <header className="dashboard-header">
        <Link className="auth-back" to="/">Back to Notes to Questions</Link>
        <UserButton />
      </header>
      <main className="auth-page">
        <h1>Study dashboard</h1>
        <p>You’re signed in to Notes to Questions.</p>
      </main>
    </div>
  )
}
