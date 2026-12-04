export function requireVerifiedTls(connectionString: string) {
  const url = new URL(connectionString)
  url.searchParams.set('sslmode', 'verify-full')
  return url.href
}
