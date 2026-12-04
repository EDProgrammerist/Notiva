const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function studyDate(value: string) {
  return dateTime.format(new Date(value))
}
