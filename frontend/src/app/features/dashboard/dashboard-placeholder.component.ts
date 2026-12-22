import { Component } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-dashboard-placeholder',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <main class="dashboard-placeholder">
      <img src="/logo.svg" alt="" width="48" height="48" />
      <h1>{{ 'nav.dashboard' | translate }}</h1>
      <p>{{ 'login.bienvenueTexte' | translate }}</p>
    </main>
  `,
  styles: [
    `
      .dashboard-placeholder { min-height: 100dvh; display: grid; place-content: center; justify-items: center; gap: 0.75rem; color: #0f172a; font: 1rem/1.5 system-ui, sans-serif; }
      h1, p { margin: 0; }
      p { color: #64748b; }
    `,
  ],
})
export class DashboardPlaceholderComponent {}