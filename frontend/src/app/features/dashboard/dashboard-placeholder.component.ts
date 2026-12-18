import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';

import { logout } from '../../state/auth/auth.actions';
import { selectUser } from '../../state/auth/auth.selectors';

@Component({
  selector: 'app-dashboard-placeholder',
  standalone: true,
  imports: [AsyncPipe, TranslateModule],
  template: `
    <main class="dashboard-placeholder">
      <img src="/logo.svg" alt="" width="48" height="48" />
      <h1>{{ 'nav.dashboard' | translate }}</h1>
      @if (user$ | async; as authUser) {
        <p>{{ authUser.user.username }}</p>
      }
      <p>{{ 'login.bienvenueTexte' | translate }}</p>
      <button type="button" (click)="signOut()">{{ 'c.deconnexion' | translate }}</button>
    </main>
  `,
  styles: [
    `
      .dashboard-placeholder { min-height: 100dvh; display: grid; place-content: center; justify-items: center; gap: 0.75rem; color: #0f172a; font: 1rem/1.5 system-ui, sans-serif; }
      h1, p { margin: 0; }
      p { color: #64748b; }
      button { margin-top: 0.5rem; padding: 0.65rem 1rem; border: 0; border-radius: 0.5rem; color: white; background: #2563eb; font: inherit; cursor: pointer; }
    `,
  ],
})
export class DashboardPlaceholderComponent {
  private readonly store = inject(Store);
  readonly user$ = this.store.select(selectUser);

  signOut(): void {
    this.store.dispatch(logout());
  }
}