import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { TableCardsDirective } from '../table-cards/table-cards.directive';

// Cellule = un rendu simple et typé : texte, code (mono), libellé (gras) ou liste de tags.
export type DataTableCell =
  | { kind: 'text'; value: string }
  | { kind: 'mono'; value: string }
  | { kind: 'strong'; value: string }
  | { kind: 'tags'; values: string[] };

// Action de ligne : le nom est renvoyé au parent qui décide du traitement (modifier, supprimer…).
export interface DataTableAction {
  name: string;
  icon: string;
  labelKey: string;
  danger?: boolean;
  disabled?: boolean;
  reason?: string;
}

export interface DataTableRow {
  id: number | string;
  cells: DataTableCell[];
  actions: DataTableAction[];
}

// Tableau générique (en-têtes + lignes + actions) bâti sur les classes globales `table.dt`.
// Réutilisé par les onglets dont la liste est un tableau plat (séries, matières, barèmes…).
@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [TranslateModule, TableCardsDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './data-table.component.html',
})
export class DataTableComponent {
  readonly columnLabelKeys = input.required<string[]>();
  readonly rows = input.required<DataTableRow[]>();
  readonly emptyMessage = input('');
  readonly action = output<{ name: string; row: DataTableRow }>();
}
