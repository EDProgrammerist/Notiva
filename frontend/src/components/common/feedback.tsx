import { Button } from '@/components/ui/button'

export function LoadingState({ children }: { children: string }) {
  return <p className="study-message" role="status">{children}</p>
}

export function ErrorMessage({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="study-message study-error" role="alert">
      <p>{message}</p>
      {retry && <Button type="button" variant="outline" onClick={retry}>Try again</Button>}
    </div>
  )
}
