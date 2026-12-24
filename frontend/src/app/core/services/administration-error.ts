import { HttpErrorResponse } from '@angular/common/http';

export function administrationErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const detail = error.error?.detail;
    if (detail && typeof detail === 'object' && typeof detail.message === 'string') return detail.message;
    if (typeof detail === 'string') return detail;
    if (error.status === 0) return 'errors.server';
  }
  return 'errors.server';
}