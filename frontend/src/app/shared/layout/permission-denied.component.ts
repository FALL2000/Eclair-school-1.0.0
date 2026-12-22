import { Component } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-permission-denied',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <section class="denied-panel" role="status">
      <i class="pi pi-lock" aria-hidden="true"></i>
      <div>
        <h1>{{ 'c.accesRefuse' | translate }}</h1>
        <p>{{ 'c.accesRefuseTexte' | translate }}</p>
      </div>
    </section>
  `,
  styles: [`
    .denied-panel { display: flex; align-items: flex-start; gap: 14px; padding: 22px; border: 1px solid #fecaca; border-radius: 10px; color: #991b1b; background: #fef2f2; }
    .denied-panel > i { margin-top: 2px; font-size: 20px; }
    h1 { margin: 0; font-size: 17px; }
    p { margin: 5px 0 0; color: #7f1d1d; font-size: 13px; }
    :host-context([data-theme='dark']) .denied-panel { border-color: #7f1d1d; color: #fecaca; background: #3b1116; }
    :host-context([data-theme='dark']) p { color: #fca5a5; }
  `],
})
export class PermissionDeniedComponent {}