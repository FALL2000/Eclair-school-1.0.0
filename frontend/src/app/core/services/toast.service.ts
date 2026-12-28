import { Injectable, signal } from '@angular/core';

export type ToastSeverity = 'success' | 'danger' | 'warn' | 'info';

export interface Toast {
  id: string;
  severity: ToastSeverity;
  title: string;
  message: string;
}

// Durée d'affichage avant disparition automatique (comme la maquette).
const AUTO_DISMISS_MS = 3800;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly items = signal<Toast[]>([]);
  readonly toasts = this.items.asReadonly();

  success(title: string, message = ''): void { this.show('success', title, message); }
  danger(title: string, message = ''): void { this.show('danger', title, message); }
  warn(title: string, message = ''): void { this.show('warn', title, message); }
  info(title: string, message = ''): void { this.show('info', title, message); }

  show(severity: ToastSeverity, title: string, message = ''): void {
    const id = crypto.randomUUID();
    this.items.update((list) => [...list, { id, severity, title, message }]);
    setTimeout(() => this.dismiss(id), AUTO_DISMISS_MS);
  }

  dismiss(id: string): void {
    this.items.update((list) => list.filter((item) => item.id !== id));
  }
}
