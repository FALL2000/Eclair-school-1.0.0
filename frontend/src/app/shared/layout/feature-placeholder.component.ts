import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-feature-placeholder',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <section class="placeholder">
      <span class="placeholder-icon"><i class="pi pi-th-large" aria-hidden="true"></i></span>
      <h1>{{ label | translate }}</h1>
      <p>{{ 'nav.moduleEnPreparation' | translate }}</p>
    </section>
  `,
  styles: [`
    .placeholder { display: grid; justify-items: center; gap: 10px; padding: clamp(30px, 8vh, 100px) 18px; color: #0f172a; text-align: center; }
    .placeholder-icon { display: grid; width: 54px; height: 54px; place-items: center; border-radius: 14px; color: #2563eb; background: #dbeafe; font-size: 20px; }
    h1 { margin: 5px 0 0; font-size: clamp(20px, 3vw, 28px); }
    p { margin: 0; color: #64748b; font-size: 14px; }
    :host-context([data-theme='dark']) .placeholder { color: #f1f5f9; }
    :host-context([data-theme='dark']) p { color: #94a3b8; }
    :host-context([data-theme='dark']) .placeholder-icon { color: #bfdbfe; background: #1e3a5f; }
  `],
})
export class FeaturePlaceholderComponent {
  private readonly route = inject(ActivatedRoute);
  readonly label = this.route.snapshot.data['navigationLabel'] as string;
}