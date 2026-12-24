import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { selectUser } from '../../../../state/auth/auth.selectors';
import { HierarchyTreeComponent, HierarchyTreeRow } from '../../../../shared/ui/hierarchy-tree/hierarchy-tree.component';
import * as actions from '../../data-access/administration.actions';
import { selectStructure } from '../../data-access/administration.selectors';
import { AdministrationEntity, AdministrationResource, parentIdOf } from '../../data-access/administration.models';

type StructureKind = 'section' | 'cycle' | 'niveau' | 'classe';
const RESOURCE: Record<StructureKind, AdministrationResource> = { section: 'sections', cycle: 'cycles', niveau: 'niveaux', classe: 'classes' };
const LABEL: Record<StructureKind, string> = { section: 'adm.section', cycle: 'adm.cycle', niveau: 'c.niveau', classe: 'c.classe' };
const PERMISSION: Record<StructureKind, string> = { section: 'section', cycle: 'cycle', niveau: 'niveau', classe: 'classe' };

@Component({
  selector: 'app-structure-tab',
  standalone: true,
  imports: [TranslateModule, HierarchyTreeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './structure-tab.component.html',
  styles: [`
    .section-heading,.toolbar,.tree-controls,header,footer{display:flex;align-items:center;justify-content:space-between;gap:12px}.section-heading{margin-bottom:16px}.section-heading h2{margin:0;font-size:17px}.section-heading p{margin:4px 0 0;color:#64748b}.toolbar{margin-bottom:12px;flex-wrap:wrap}.search{display:flex;align-items:center;gap:8px;color:#475569}.search input,form input,form select{min-height:36px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#0f172a;font:inherit}.tree-controls button,.error-box button{border:0;background:transparent;color:#2563eb;cursor:pointer}.primary-button,.danger-button{min-height:36px;padding:0 13px;border:0;border-radius:6px;color:white;background:#2563eb;font:inherit;font-weight:600;cursor:pointer}.danger-button{background:#b91c1c}.status{padding:14px;color:#64748b}.error-box,.form-error{padding:10px;border-radius:6px;color:#991b1b;background:#fee2e2}.dialog-backdrop{position:fixed;z-index:110;inset:0;display:grid;place-items:center;padding:16px;background:rgb(15 23 42 / 48%)}.dialog{width:min(480px,100%);padding:18px;border:1px solid #e2e8f0;border-radius:12px;background:white;box-shadow:0 12px 32px rgb(15 23 42 / 20%)}.dialog header{margin-bottom:16px}.dialog h2{margin:0;font-size:17px}.close{border:0;background:transparent;font-size:22px;cursor:pointer}.dialog form{display:grid;gap:12px}.dialog form label{display:grid;gap:5px;color:#475569;font-weight:600}.dialog footer{justify-content:flex-end;margin-top:6px}.dialog footer button:not(.primary-button):not(.danger-button){min-height:36px;padding:0 12px;border:1px solid #cbd5e1;border-radius:6px;background:white;color:#334155;cursor:pointer}.parent-note{margin:0;color:#64748b;font-size:13px}:host-context([data-theme='dark']) .section-heading p,:host-context([data-theme='dark']) .search,:host-context([data-theme='dark']) .parent-note{color:#cbd5e1}:host-context([data-theme='dark']) .dialog{border-color:#334155;background:#111c2f;color:#f1f5f9}:host-context([data-theme='dark']) .dialog input,:host-context([data-theme='dark']) .dialog select{border-color:#475569;background:#1e293b;color:#f1f5f9}
  `],
})
export class StructureTabComponent {
  readonly labels = LABEL;
  private readonly store = inject(Store);
  private readonly translate = inject(TranslateService);
  readonly data$ = this.store.select(selectStructure);
  readonly user$ = this.store.select(selectUser);
  readonly query = signal('');
  readonly collapsed = signal<ReadonlySet<string>>(new Set());
  readonly draft = signal<{ kind: StructureKind; id?: number; parentId?: number; code: string; libelle: string; montantInscription?: number } | null>(null);
  readonly deleting = signal<HierarchyTreeRow | null>(null);
  readonly formError = signal('');
  readonly saving = signal(false);
  private readonly actions$ = inject(Actions);
  private readonly user = this.store.selectSignal(selectUser);
  readonly structure = signal<{ sections: AdministrationEntity[]; cycles: (AdministrationEntity & { id_section: number })[]; niveaux: (AdministrationEntity & { id_cycle: number; montant_inscription: number; id_serie: number | null })[]; classes: (AdministrationEntity & { id_niveau: number })[]; loading: boolean; errors: string[] }>({ sections: [], cycles: [], niveaux: [], classes: [], loading: false, errors: [] });
  readonly loading = computed(() => this.structure().loading);
  readonly error = computed(() => this.structure().errors[0] ?? null);
  readonly editing = this.draft;

  constructor() {
    this.store.select(selectStructure).subscribe((value) => this.structure.set(value));
    this.actions$.pipe(ofType(actions.saveAdministrationEntitySuccess, actions.saveAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId !== this.activeRequestId()) return;
      this.saving.set(false);
      if ('error' in result) this.formError.set(result.error);
      else this.draft.set(null);
    });
    this.actions$.pipe(ofType(actions.deleteAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId === this.deleteRequestId()) {
        this.deleting.set(null);
        this.operationError.set(result.error);
      }
    });
    for (const resource of ['sections', 'cycles', 'niveaux', 'classes'] as const) this.store.dispatch(actions.loadAdministrationResource({ resource }));
  }

  readonly rows = computed<HierarchyTreeRow[]>(() => {
    const rows = this.buildRows();
    const query = this.query().trim().toLocaleLowerCase();
    return query ? rows.filter((row) => `${row.label} ${row.code}`.toLocaleLowerCase().includes(query)) : rows;
  });

  private buildRows(): HierarchyTreeRow[] {
    const rows: HierarchyTreeRow[] = [];
    for (const section of this.structure().sections) this.appendSectionRows(section, rows);
    return rows;
  }

  private appendSectionRows(section: AdministrationEntity, rows: HierarchyTreeRow[]): void {
    const cycles = this.children('cycles', section.id);
    rows.push(this.createRow('section', section, 0, this.translate.instant('adm.nbCycles', { n: cycles.length }), cycles.length, 'cycle', section.id));
    if (!this.isExpanded('section', section.id)) return;
    for (const cycle of cycles) this.appendCycleRows(cycle, rows);
  }

  private appendCycleRows(cycle: AdministrationEntity, rows: HierarchyTreeRow[]): void {
    const niveaux = this.children('niveaux', cycle.id);
    rows.push(this.createRow('cycle', cycle, 1, this.translate.instant('adm.nbNiveaux', { n: niveaux.length }), niveaux.length, 'niveau', cycle.id));
    if (!this.isExpanded('cycle', cycle.id)) return;
    for (const niveau of niveaux) this.appendNiveauRows(niveau, rows);
  }

  private appendNiveauRows(niveau: AdministrationEntity, rows: HierarchyTreeRow[]): void {
    const classes = this.children('classes', niveau.id);
    const fee = Number(niveau['montant_inscription'] ?? 0).toLocaleString();
    rows.push(this.createRow('niveau', niveau, 2, this.translate.instant('adm.inscriptionDe', { m: fee }), classes.length, 'classe', niveau.id));
    if (!this.isExpanded('niveau', niveau.id)) return;
    for (const classe of classes) rows.push(this.createRow('classe', classe, 3, '', 0));
  }

  private children(resource: 'cycles' | 'niveaux' | 'classes', parentId: number): AdministrationEntity[] {
    return this.structure()[resource].filter((item) => parentIdOf(item, resource) === parentId);
  }

  private createRow(kind: StructureKind, item: AdministrationEntity, depth: number, details: string, childCount: number, addKind?: StructureKind, addParentId?: number): HierarchyTreeRow {
    const permission = PERMISSION[kind];
    const row: HierarchyTreeRow = {
      key: `${kind}:${item.id}`, kind, kindLabel: LABEL[kind], label: item.libelle, code: item.code,
      depth, details, childCount, canEdit: this.can(`${permission}:modifier`),
      canDelete: this.can(`${permission}:supprimer`), expanded: this.isExpanded(kind, item.id),
    };
    if (addKind && this.can(`${PERMISSION[addKind]}:ajouter`)) {
      row.addKind = addKind;
      row.addKindLabel = LABEL[addKind];
      row.addParentId = addParentId;
    }
    return row;
  }

  private isExpanded(kind: StructureKind, id: number): boolean { return !this.collapsed().has(`${kind}:${id}`); }

  can(permission: string): boolean {
    const user = this.user();
    return !!user && (user.is_super_admin || user.permissions.includes('*') || user.permissions.includes(permission));
  }
  reload(): void { for (const resource of ['sections', 'cycles', 'niveaux', 'classes'] as const) this.store.dispatch(actions.loadAdministrationResource({ resource, force: true })); }
  toggle(key: string): void {
    const next = new Set(this.collapsed());
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    this.collapsed.set(next);
  }
  expandAll(): void { this.collapsed.set(new Set()); }
  collapseAll(): void { this.collapsed.set(new Set(this.rows().filter((row) => row.childCount).map((row) => row.key))); }
  openCreate(kind: string, parentId?: number): void { this.draft.set({ kind: kind as StructureKind, parentId, code: '', libelle: '', montantInscription: 0 }); this.selectedParent.set(parentId ?? 0); this.formError.set(''); }
  openEdit(row: HierarchyTreeRow): void {
    const resource = RESOURCE[row.kind as StructureKind] as 'sections' | 'cycles' | 'niveaux' | 'classes';
    const item = this.structure()[resource].find((entry) => Number(entry['id']) === Number(row.key.split(':')[1]));
    if (!item) return;
    this.draft.set({ kind: row.kind as StructureKind, id: Number(item['id']), parentId: parentIdOf(item, resource) ?? undefined, code: String(item['code']), libelle: String(item['libelle']), montantInscription: Number(item['montant_inscription'] ?? 0) });
  }
  readonly selectedParent = signal(0);
  readonly operationError = signal('');
  private readonly activeRequestId = signal('');
  private readonly deleteRequestId = signal('');
  parents(kind: string): AdministrationEntity[] {
    const data = this.structure();
    switch (kind) {
      case 'cycle': return data.sections;
      case 'niveau': return data.cycles;
      case 'classe': return data.niveaux;
      default: return [];
    }
  }
  parentLabel(kind: string): string {
    switch (kind) {
      case 'cycle': return 'adm.section';
      case 'niveau': return 'adm.cycle';
      default: return 'c.niveau';
    }
  }
  updateDraft(field: 'code' | 'libelle' | 'montantInscription', value: string | number): void { this.draft.update((draft) => draft ? { ...draft, [field]: value } : draft); }
  save(): void {
    const draft = this.draft();
    if (!draft) return;
    if (!draft.code.trim() || !draft.libelle.trim()) { this.formError.set(this.translate.instant('adm.errChamps')); return; }
    if (draft.kind === 'niveau' && Number(draft.montantInscription) < 0) { this.formError.set(this.translate.instant('adm.errMontant')); return; }
    const parentId = draft.parentId ?? this.selectedParent();
    if (draft.kind !== 'section' && !parentId) { this.formError.set(this.translate.instant('adm.errParent', { p: this.translate.instant(this.parentLabel(draft.kind)) })); return; }
    const entity: Record<string, unknown> = { code: draft.code.trim(), libelle: draft.libelle.trim() };
    if (draft.kind === 'niveau') entity['montant_inscription'] = Number(draft.montantInscription ?? 0);
    const requestId = crypto.randomUUID();
    this.activeRequestId.set(requestId);
    this.saving.set(true);
    this.store.dispatch(actions.saveAdministrationEntity({ resource: RESOURCE[draft.kind], id: draft.id, entity, parentId: draft.kind === 'section' ? undefined : parentId, requestId }));
  }
  askDelete(row: HierarchyTreeRow): void { this.deleting.set(row); }
  confirmDelete(): void {
    const row = this.deleting();
    if (!row) return;
    const requestId = crypto.randomUUID();
    this.deleteRequestId.set(requestId);
    this.operationError.set('');
    this.store.dispatch(actions.deleteAdministrationEntity({ resource: RESOURCE[row.kind as StructureKind], id: Number(row.key.split(':')[1]), requestId }));
  }
  closeDialog(): void { this.draft.set(null); }
}