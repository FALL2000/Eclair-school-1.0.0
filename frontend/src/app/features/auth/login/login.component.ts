import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, inject, PLATFORM_ID, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { catchError, map, of, startWith } from 'rxjs';

import { AuthService, SchoolInformation } from '../../../core/services/auth.service';
import { TranslationService } from '../../../core/services/translation';
import { login } from '../../../state/auth/auth.actions';
import {
  selectAuthError,
  selectAuthLoading,
} from '../../../state/auth/auth.selectors';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, TranslateModule],
  styleUrl: './login.component.scss',
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly store = inject(Store);
  private readonly authService = inject(AuthService);
  private readonly translation = inject(TranslationService);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  readonly isDark = signal(false);

  readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly loading$ = this.store.select(selectAuthLoading);
  readonly error$ = this.store.select(selectAuthError);
  readonly language$ = this.translate.onLangChange.pipe(
    map((event) => event.lang),
    startWith(this.translate.currentLang || 'fr'),
  );
  readonly school$ = this.authService.schoolInformation().pipe(
    catchError(() => of(null)),
    startWith<SchoolInformation | null>(null),
  );

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const dark = localStorage.getItem('eclair_theme') === 'dark';
      this.isDark.set(dark);
      this.document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
    }
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.form.pending) return;
    const { username, password } = this.form.getRawValue();
    this.store.dispatch(login({ username, password }));
  }

  setLanguage(language: 'fr' | 'en'): void {
    this.translation.use(language);
  }

  toggleTheme(): void {
    const dark = !this.isDark();
    this.isDark.set(dark);
    this.document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('eclair_theme', dark ? 'dark' : 'light');
    }
  }
}