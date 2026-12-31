import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { TableCardsDirective } from '../table-cards/table-cards.directive';

// Colonne supplémentaire d'une ligne (après la colonne « libellé », avant la colonne des actions).
export type HierarchyTreeCell =
  | { kind: 'text'; value: string }
  | { kind: 'text-small'; value: string }
  | { kind: 'mono'; value: string }
  | { kind: 'mono-small'; value: string }
  | { kind: 'tag'; value: string; tagStyle?: 'info' | 'warn' | 'secondary' };

export interface HierarchyTreeRow {
  key: string;
  // Identifiant de branche : sert de classe CSS (struct-<kind>) et à la logique de rendu.
  kind: string;
  // Ligne de groupe : libellé non gras, icône, colonnes non passées en majuscules.
  group: boolean;
  label: string;
  // Icône PrimeIcons affichée avant le libellé (lignes de groupe).
  icon?: string;
  // Tag affiché avant le libellé (lignes non-groupe de la structure).
  tagLabelKey?: string;
  tagStyle?: 'info' | 'secondary';
  // Code affiché en ligne avant le libellé (lignes « matière »).
  inlineCode?: string;
  // Détail affiché en ligne après le libellé (ligne de groupe, ex. « 3 matière(s) »).
  inlineDetail?: string;
  depth: number;
  // Colonnes supplémentaires (entre le libellé et les actions).
  cells: HierarchyTreeCell[];
  childCount: number;
  // Message de l'état vide d'une branche (kind « vide »).
  message?: string;
  addKind?: string;
  addKindLabel?: string;
  addParentId?: number;
  canEdit: boolean;
  canDelete: boolean;
  // Renseigné quand la suppression est désactivée (ex. année scolaire en cours) : sert de tooltip.
  deleteReason?: string;
  expanded: boolean;
}

@Component({
  selector: 'app-hierarchy-tree',
  standalone: true,
  imports: [TranslateModule, TableCardsDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hierarchy-tree.component.html',
  styleUrls: ['./hierarchy-tree.component.scss'],
})
export class HierarchyTreeComponent {
  readonly rows = input.required<HierarchyTreeRow[]>();
  // En-têtes traduits, colonne des actions exclue (la 1re colonne est celle du libellé / de l'arbre).
  readonly columnLabelKeys = input<string[]>(['c.libelle', 'c.code', 'adm.details']);
  // Décalage (px) appliqué par niveau de profondeur.
  readonly indentation = input(22);
  // Message affiché lorsqu'il n'y a aucune ligne (traduit).
  readonly emptyMessage = input('');
  readonly emptyMessageParams = input<Record<string, unknown>>({});
  readonly toggleNode = output<string>();
  readonly add = output<{ kind: string; parentId: number }>();
  readonly edit = output<HierarchyTreeRow>();
  readonly remove = output<HierarchyTreeRow>();
}
