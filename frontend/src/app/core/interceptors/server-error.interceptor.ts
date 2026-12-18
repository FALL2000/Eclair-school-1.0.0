import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { catchError, throwError } from 'rxjs';

/** Normalise les réponses serveur 5xx avec un message localisé pour toute l'application. */
export const serverErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const translate = inject(TranslateService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status < 500 || error.status > 599) {
        return throwError(() => error);
      }

      const message = translate.instant('errors.server');
      return throwError(
        () =>
          new HttpErrorResponse({
            error: { detail: message },
            headers: error.headers,
            status: error.status,
            url: error.url ?? undefined,
          }),
      );
    }),
  );
};