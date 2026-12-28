import { HttpErrorResponse } from '@angular/common/http';

// Le backend renvoie des erreurs sous la forme { detail: { error_code, message } }.
// On ne doit jamais afficher son message brut (toujours en français) : on traduit par le code.
const ERROR_KEYS: Record<string, string> = {
  CANNOT_DELETE: 'errors.cannotDelete',
};

export function administrationErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const detail = error.error?.detail;
    if (detail && typeof detail === 'object' && typeof detail.error_code === 'string') {
      return ERROR_KEYS[detail.error_code] ?? 'errors.server';
    }
    if (error.status === 0) return 'errors.server';
  }
  return 'errors.server';
}
