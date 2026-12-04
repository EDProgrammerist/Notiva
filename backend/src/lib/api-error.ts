export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly retryAt?: Date) {
    super(message)
  }
}
