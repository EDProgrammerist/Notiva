import { UserButton } from '@clerk/react'
import { Link, Outlet, useMatch } from 'react-router'
import { Button } from '@/components/ui/button'

export function StudyLayout() {
  const onDashboard = useMatch('/app')

  if (onDashboard) return <Outlet />

  return (
    <div className="wrap">
      <header className="dashboard-header">
        <Button asChild variant="ghost" className="min-h-11">
          <Link to="/app">
            <span aria-hidden="true" className="size-2 rotate-45 border-b-2 border-l-2" />
            Back to dashboard
          </Link>
        </Button>
        <UserButton />
      </header>
      <main className="study-main">
        <Outlet />
      </main>
    </div>
  )
}
