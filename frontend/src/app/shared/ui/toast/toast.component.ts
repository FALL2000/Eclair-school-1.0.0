import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService, ToastSeverity } from '../../../core/services/toast.service';

// Icônes PrimeIcons par sévérité (identiques à la maquette).
const ICONS: Record<ToastSeverity, string> = {
  success: 'pi-check-circle',
  danger: 'pi-times-circle',
  warn: 'pi-exclamation-triangle',
  info: 'pi-info-circle',
};

@Component({
  selector: 'app-toast',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './toast.component.html',
})
export class ToastComponent {
  private readonly service = inject(ToastService);
  readonly toasts = this.service.toasts;
  readonly icons = ICONS;
}
