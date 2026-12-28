import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

export type HierarchyTreeKind = 'section' | 'cycle' | 'niveau' | 'classe' | 'vide';

export interface HierarchyTreeRow {
  key: string;
  kind: HierarchyTreeKind;
  label: string;
  code: string;
  depth: number;
  details: string;
  childCount: number;
  kindLabel: string;
  message: string;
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
  imports: [TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hierarchy-tree.component.html',
  styleUrls: ['./hierarchy-tree.component.scss'],
})
export class HierarchyTreeComponent {
  readonly rows = input.required<HierarchyTreeRow[]>();
  readonly toggleNode = output<string>();
  readonly add = output<{ kind: string; parentId: number }>();
  readonly edit = output<HierarchyTreeRow>();
  readonly remove = output<HierarchyTreeRow>();
}
