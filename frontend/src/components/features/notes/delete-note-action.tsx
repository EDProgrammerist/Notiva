import { Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { ErrorMessage } from '@/components/common/feedback'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { AnimatedConfirmButton } from '@/components/ui/animated-confirm-button'
import { Button } from '@/components/ui/button'
import { requestMessage } from '@/lib/axios'

export function DeleteNoteAction({ noteId, remove, onDeleted, label }: {
  noteId: string
  remove: (id: string) => Promise<void>
  onDeleted: () => void
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const deleted = useRef(false)

  async function removeNote(animationFinished: Promise<void>) {
    if (deleting) return
    setDeleting(true)
    setError('')
    try {
      await Promise.all([remove(noteId), animationFinished])
      deleted.current = true
      setOpen(false)
    } catch (failure) {
      setError(requestMessage(failure))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => {
      if (deleting) return
      if (next) setError('')
      setOpen(next)
    }}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" aria-label={label}
          className="min-h-11 text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 aria-hidden="true" />Delete note
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="dashboard-theme text-foreground" onCloseAutoFocus={(event) => {
        if (!deleted.current) return
        event.preventDefault()
        deleted.current = false
        onDeleted()
      }}>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete note?</AlertDialogTitle>
          <AlertDialogDescription>This permanently deletes the note, its quizzes, and past attempts.</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <ErrorMessage message={error} />}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting} className="min-h-11">Cancel</AlertDialogCancel>
          <AnimatedConfirmButton busy={deleting} onConfirm={removeNote}>
            {deleting ? 'Deleting…' : 'Delete note'}
          </AnimatedConfirmButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
