import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

export interface HierarchyTreeRow {
  key: string;
  kind: string;
  kindLabel: string;
  label: string;
  code: string;
  depth: number;
  details: string;
  childCount: number;
  addKind?: string;
  addKindLabel?: string;
  addParentId?: number;
  canEdit: boolean;
  canDelete: boolean;
  expanded: boolean;
}

@Component({
  selector: 'app-hierarchy-tree',
  standalone: true,
  imports: [TranslateModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tree-table-wrap">
      <table class="tree-table">
        <thead><tr><th>{{ 'c.libelle' | translate }}</th><th>{{ 'c.code' | translate }}</th><th>{{ 'adm.details' | translate }}</th><th><span class="sr-only">{{ 'adm.actions' | translate }}</span></th></tr></thead>
        <tbody>
          @for (row of rows(); track row.key) {
            <tr [class.section-row]="row.kind === 'section'">
              <td><div class="tree-label" [style.padding-left.px]="row.depth * 22">
                @if (row.childCount > 0) {
                  <button type="button" class="tree-toggle" (click)="toggleNode.emit(row.key)" [attr.aria-expanded]="row.expanded" [attr.aria-label]="(row.expanded ? 'adm.plier' : 'adm.deplier') | translate">{{ row.expanded ? '−' : '+' }}</button>
                } @else { <span class="tree-spacer"></span> }
                <span class="kind-tag">{{ row.kindLabel | translate }}</span><strong>{{ row.label }}</strong>
              </div></td>
              <td class="code-cell">{{ row.code }}</td><td>{{ row.details }}</td>
              <td class="actions-cell">
                @if (row.addKind && row.addParentId !== undefined && row.addKindLabel) { <button type="button" class="action-button add" (click)="add.emit({ kind: row.addKind, parentId: row.addParentId })" [attr.aria-label]="('adm.ajouterStruct' | translate:{ type: (row.addKindLabel | translate) })">+ {{ row.addKindLabel | translate }}</button> }
                @if (row.canEdit) { <button type="button" class="action-icon" (click)="edit.emit(row)" [attr.aria-label]="'c.modifier' | translate">✎</button> }
                @if (row.canDelete) { <button type="button" class="action-icon danger" (click)="remove.emit(row)" [attr.aria-label]="'c.supprimer' | translate">×</button> }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="empty-state">{{ 'adm.structureVide' | translate }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .tree-table-wrap{overflow:auto}.tree-table{width:100%;border-collapse:collapse;font-size:13px}.tree-table th,.tree-table td{padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:left}.tree-table th{background:#f8fafc;color:#475569;font-weight:600}.section-row{background:#eff6ff}.tree-label{display:flex;min-width:230px;align-items:center;gap:8px}.tree-toggle,.tree-spacer{display:grid;width:24px;height:24px;flex:none;place-items:center}.tree-toggle{border:0;border-radius:5px;background:#f1f5f9;color:#334155;cursor:pointer}.tree-toggle:hover{background:#dbeafe}.kind-tag{padding:2px 6px;border-radius:999px;background:#e0f2fe;color:#0369a1;font-size:11px;white-space:nowrap}.section-row .kind-tag{background:#dbeafe;color:#1d4ed8}.code-cell{font-family:ui-monospace,monospace;white-space:nowrap}.actions-cell{display:flex;justify-content:flex-end;align-items:center;gap:4px;white-space:nowrap}.action-button,.action-icon{min-height:30px;border:0;border-radius:5px;background:transparent;color:#2563eb;cursor:pointer}.action-button{padding:0 7px;font:inherit}.action-button:hover,.action-icon:hover{background:#eff6ff}.action-icon{width:30px;font-size:17px}.action-icon.danger{color:#b91c1c}.empty-state{padding:30px;text-align:center;color:#64748b}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}:host-context([data-theme='dark']) .tree-table th{background:#1e293b;color:#cbd5e1}:host-context([data-theme='dark']) .tree-table td{border-color:#334155}:host-context([data-theme='dark']) .section-row{background:#172b48}:host-context([data-theme='dark']) .tree-label strong{color:#f1f5f9}:host-context([data-theme='dark']) .tree-toggle{background:#334155;color:#f1f5f9}:host-context([data-theme='dark']) .kind-tag{background:#164e63;color:#e0f2fe}:host-context([data-theme='dark']) .section-row .kind-tag{background:#1e3a5f;color:#bfdbfe}
  `],
})
export class HierarchyTreeComponent {
  readonly rows = input.required<HierarchyTreeRow[]>();
  readonly toggleNode = output<string>();
  readonly add = output<{ kind: string; parentId: number }>();
  readonly edit = output<HierarchyTreeRow>();
  readonly remove = output<HierarchyTreeRow>();
}