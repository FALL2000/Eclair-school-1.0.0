import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { catchError, forkJoin, of, startWith } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';

const FALLBACK_LOGO = '/logo.svg';

@Component({
  selector: 'app-school-identity',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './school-identity.html',
  styleUrl: './school-identity.scss',
})
export class SchoolIdentity {
  private readonly authService = inject(AuthService);

  readonly identity$ = forkJoin({
    school: this.authService.schoolInformation().pipe(catchError(() => of(null))),
    year: this.authService.schoolYear().pipe(catchError(() => of(null))),
  }).pipe(startWith({ school: null, year: null }));

  onLogoError(event: Event): void {
    const image = event.currentTarget;
    if (image instanceof HTMLImageElement && image.src !== new URL(FALLBACK_LOGO, image.baseURI).href) {
      image.src = FALLBACK_LOGO;
    }
  }
}
