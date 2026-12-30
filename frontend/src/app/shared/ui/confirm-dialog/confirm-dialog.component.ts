import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

// Dialogue de confirmation partagé : même structure que la maquette (.overlay > dialog.dialog).
// Le parent décide de son ouverture via @if et écoute (confirm)/(cancel).
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirm-dialog.component.html',
})
export class ConfirmDialogComponent {
  readonly titleKey = input('c.confirmation');
  readonly messageKey = input.required<string>();
  readonly messageParams = input<Record<string, unknown>>({});
  // Texte additionnel déjà traduit (ex. « Les niveaux X n'auront plus de série. »).
  readonly detail = input('');
  readonly confirm = output<void>();
  // « cancel » étant un événement DOM natif (HTMLDialogElement), on nomme la sortie « dismiss ».
  readonly dismiss = output<void>();
}
