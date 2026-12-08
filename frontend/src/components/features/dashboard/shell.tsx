import { useClerk, UserButton } from '@clerk/react'
import { Bell, ChartNoAxesColumnIncreasing, CircleHelp, ClipboardCheck, FileText, House, Menu, Moon, Search, Settings, Sun } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useTheme } from '@/lib/theme'

const sectionLinks = [
  { label: 'Notes', href: '#saved-notes', icon: FileText },
  { label: 'Quizzes', href: '#saved-quizzes', icon: ClipboardCheck },
  { label: 'Progress', href: '#study-streak', icon: ChartNoAxesColumnIncreasing },
]

const navigationItem = 'flex min-h-12 w-full items-center gap-3.5 rounded-xl px-4 text-left text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground 2xl:text-lg 2xl:leading-6'

function SidebarNavigation({ onNavigate, onSettings }: { onNavigate?: () => void; onSettings: () => void }) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-5 pb-9 pt-7">
      <Link to="/" className="mb-11 flex min-h-11 w-fit items-center gap-3 rounded-md px-3 font-display text-2xl font-semibold tracking-tight" onClick={onNavigate}>
        <img src="/notiva-logo.png" alt="" width={36} height={36} className="size-9 shrink-0 object-contain dark:rounded-md dark:bg-dashboard-icon-tile" /> Notiva
      </Link>
      <nav aria-label="Study navigation" className="grid gap-2 border-b border-border pb-6">
        <a href="#study-dashboard" aria-current="page" onClick={onNavigate} className={`${navigationItem} bg-accent font-semibold aria-[current=page]:text-accent-foreground aria-[current=page]:hover:text-accent-foreground`}>
          <House className="size-5" aria-hidden="true" /> Dashboard
        </a>
        {sectionLinks.map(({ label, href, icon: Icon }) => (
          <a className={navigationItem} key={href} href={href} onClick={onNavigate}>
            <Icon className="size-5" aria-hidden="true" /> {label}
          </a>
        ))}
      </nav>
      <nav aria-label="Account and help" className="mt-auto grid gap-2 pt-8">
        <button className={navigationItem} type="button" onClick={onSettings}>
          <Settings className="size-5" aria-hidden="true" /> Settings
        </button>
        <a className={navigationItem} href="/#faq" onClick={onNavigate}>
          <CircleHelp className="size-5" aria-hidden="true" /> Help &amp; Support
        </a>
      </nav>
    </div>
  )
}

function ThemeMenu() {
  const { theme, setTheme } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-lg" className="size-11" aria-label="Change theme">
          <Sun className="size-5 dark:hidden" aria-hidden="true" />
          <Moon className="hidden size-5 dark:block" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="dashboard-theme">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => {
          if (value === 'light' || value === 'dark' || value === 'system') setTheme(value)
        }}>
          <DropdownMenuRadioItem value="light" className="min-h-10">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark" className="min-h-10">Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system" className="min-h-10">System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NotificationsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-lg" className="size-11" aria-label="Notifications">
          <Bell className="size-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="dashboard-theme w-56">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <p className="px-2 py-2 text-sm text-muted-foreground">Notifications aren’t available yet.</p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DashboardShell({ children, search, onSearch }: { children: ReactNode; search: string; onSearch: (value: string) => void }) {
  const clerk = useClerk()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const settingsRequested = useRef(false)

  return (
    <div className="dashboard-theme min-h-dvh bg-background text-foreground lg:pl-[264px]">
      <a href="#study-dashboard" className="sr-only rounded-md bg-card px-4 py-3 focus:not-sr-only focus:fixed focus:z-[60] focus:top-2 focus:left-2">Skip to dashboard</a>
      <aside className="fixed inset-y-0 left-0 hidden w-[264px] border-r border-border bg-sidebar lg:block" aria-label="Sidebar">
        <SidebarNavigation onSettings={() => clerk.openUserProfile()} />
      </aside>

      <header className="border-b border-border bg-card/65">
        <div className="mx-auto flex min-h-[82px] max-w-[90rem] flex-wrap items-center justify-end gap-2 px-4 py-3 sm:flex-nowrap sm:px-6 lg:gap-4 lg:px-9">
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="ghost" size="icon-lg" className="mr-auto size-11 lg:hidden" aria-label="Open navigation">
                <Menu className="size-6" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="dashboard-theme w-[min(264px,calc(100%-2.75rem))] gap-0 border-border bg-sidebar text-foreground" onCloseAutoFocus={(event) => {
              if (!settingsRequested.current) return
              settingsRequested.current = false
              event.preventDefault()
              clerk.openUserProfile()
            }}>
              <SheetTitle className="sr-only">Study navigation</SheetTitle>
              <SheetDescription className="sr-only">Jump to dashboard sections or open account settings.</SheetDescription>
              <SidebarNavigation onNavigate={() => setSidebarOpen(false)} onSettings={() => {
                settingsRequested.current = true
                setSidebarOpen(false)
              }} />
            </SheetContent>
          </Sheet>

          <div role="search" className="relative order-last w-full sm:order-none sm:max-w-[380px]">
            <Search className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-5 text-muted-foreground" aria-hidden="true" />
            <Input type="search" aria-label="Search notes and quizzes" placeholder="Search notes or quizzes…"
              className="h-11 rounded-xl bg-background pl-11 text-foreground shadow-none dark:bg-background"
              value={search} onChange={(event) => onSearch(event.target.value)} />
          </div>

          <ThemeMenu />
          <NotificationsMenu />
          <UserButton appearance={{ elements: {
            userButtonTrigger: { minWidth: '44px', minHeight: '44px', justifyContent: 'center' },
            userButtonAvatarBox: { width: '44px', height: '44px' },
          } }} />
        </div>
      </header>

      <main id="study-dashboard" tabIndex={-1} className="mx-auto max-w-[90rem] px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-9">
        {children}
      </main>
    </div>
  )
}
