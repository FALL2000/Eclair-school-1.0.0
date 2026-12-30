import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Actions, ofType } from '@ngrx/effects';
import { SkeletonModule } from 'primeng/skeleton';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { selectUser } from '../../../../state/auth/auth.selectors';
import { AuthService, SchoolYearInformation } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { HierarchyTreeCell, HierarchyTreeComponent, HierarchyTreeRow } from '../../../../shared/ui/hierarchy-tree/hierarchy-tree.component';
import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import * as actions from '../../data-access/administration.actions';
import { selectStructure } from '../../data-access/administration.selectors';
import { AdministrationEntity, AdministrationResource, parentIdOf } from '../../data-access/administration.models';

type StructureKind = 'section' | 'cycle' | 'niveau' | 'classe';
type StructureResource = 'sections' | 'cycles' | 'niveaux' | 'classes';

const RESOURCE: Record<StructureKind, StructureResource> = { section: 'sections', cycle: 'cycles', niveau: 'niveaux', classe: 'classes' };
const LABEL: Record<StructureKind, string> = { section: 'adm.section', cycle: 'adm.cycle', niveau: 'c.niveau', classe: 'c.classe' };
// Libellé traduit par ressource (pour les toasts de succès)
const RESOURCE_LABEL: Partial<Record<AdministrationResource, string>> = { sections: LABEL.section, cycles: LABEL.cycle, niveaux: LABEL.niveau, classes: LABEL.classe };
// Cascade de parents : mêmes règles que la maquette (section > cycle > niveau > classe)
const PARENT_CHAIN: Record<StructureKind, StructureKind[]> = {
  section: [], cycle: ['section'], niveau: ['section', 'cycle'], classe: ['section', 'cycle', 'niveau'],
};

interface StructureDraft {
  kind: StructureKind;
  id?: number;
  code: string;
  libelle: string;
  montantInscription: number;
  serieId?: number;
  sectionId?: number;
  cycleId?: number;
  niveauId?: number;
  locked: boolean;
}

interface StructureData {
  sections: AdministrationEntity[];
  cycles: (AdministrationEntity & { id_section: number })[];
  niveaux: (AdministrationEntity & { id_cycle: number; montant_inscription: number; id_serie: number | null })[];
  classes: (AdministrationEntity & { id_niveau: number })[];
  series: AdministrationEntity[];
  loading: boolean;
  errors: string[];
}

@Component({
  selector: 'app-structure-tab',
  standalone: true,
  imports: [TranslateModule, HierarchyTreeComponent, ConfirmDialogComponent, SkeletonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './structure-tab.component.html',
})
export class StructureTabComponent {
  private readonly store = inject(Store);
  private readonly translate = inject(TranslateService);
  private readonly actions$ = inject(Actions);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly user = this.store.selectSignal(selectUser);
  // Année scolaire en cours (non clôturée) : la suppression y est interdite (comme la maquette).
  private readonly schoolYear = signal<SchoolYearInformation | null>(null);

  // Boutons d'en-tête : seuls les ajouts autorisés sont affichés (le 1er en primaire, les suivants en secondaire)
  readonly createKinds = computed(() => (['section', 'cycle', 'niveau', 'classe'] as StructureKind[]).filter((kind) => this.can(`${kind}:ajouter`)));
  readonly collapsed = signal<ReadonlySet<string>>(new Set());
  readonly draft = signal<StructureDraft | null>(null);
  readonly deleting = signal<HierarchyTreeRow | null>(null);
  readonly formError = signal('');
  readonly saving = signal(false);
  readonly operationError = signal('');
  private readonly activeRequestId = signal('');
  private readonly deleteRequestId = signal('');

  readonly structure = signal<StructureData>({ sections: [], cycles: [], niveaux: [], classes: [], series: [], loading: false, errors: [] });
  readonly loading = computed(() => this.structure().loading);
  readonly error = computed(() => this.structure().errors[0] ?? null);
  readonly editing = this.draft;

  constructor() {
    this.store.select(selectStructure).subscribe((value) => this.structure.set(value));
    this.actions$.pipe(ofType(actions.saveAdministrationEntitySuccess, actions.saveAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId !== this.activeRequestId()) return;
      this.saving.set(false);
      if ('error' in result) {
        this.formError.set(result.error);
      } else {
        this.notifySaved(result.resource, result.entity);
        this.draft.set(null);
      }
    });
    this.actions$.pipe(ofType(actions.deleteAdministrationEntitySuccess), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId !== this.deleteRequestId()) return;
      const row = this.deleting();
      this.deleting.set(null);
      this.operationError.set('');
      this.toast.success(this.translate.instant('adm.structSupprime'), row?.label ?? '');
    });
    this.actions$.pipe(ofType(actions.deleteAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId === this.deleteRequestId()) {
        this.deleting.set(null);
        this.operationError.set(result.error);
      }
    });
    for (const resource of ['sections', 'cycles', 'niveaux', 'classes', 'series'] as const) this.store.dispatch(actions.loadAdministrationResource({ resource }));
    this.authService.schoolYear().pipe(catchError(() => of(null)), takeUntilDestroyed()).subscribe((year) => this.schoolYear.set(year));
  }

  readonly rows = computed<HierarchyTreeRow[]>(() => {
    const rows: HierarchyTreeRow[] = [];
    for (const section of this.structure().sections) this.appendSectionRows(section, rows);
    return rows;
  });

  // Section > cycles : la section est un groupe, les cycles sont repliables
  private appendSectionRows(section: AdministrationEntity, rows: HierarchyTreeRow[]): void {
    const cycles = this.children('cycles', section.id);
    const cells: HierarchyTreeCell[] = [
      { kind: 'mono', value: String(section.code) },
      { kind: 'text', value: this.translate.instant('adm.nbCycles', { n: cycles.length }) },
    ];
    rows.push(this.createRow('section', section, 0, cells, cycles.length, 'cycle', section.id));
    if (!this.isExpanded('section', section.id)) return;
    if (!cycles.length) { rows.push(this.emptyRow('section', section.id, 0, 'adm.aucunCycle')); return; }
    for (const cycle of cycles) this.appendCycleRows(cycle, rows);
  }

  private appendCycleRows(cycle: AdministrationEntity, rows: HierarchyTreeRow[]): void {
    const niveaux = this.children('niveaux', cycle.id);
    const cells: HierarchyTreeCell[] = [
      { kind: 'mono-small', value: String(cycle.code) },
      { kind: 'text-small', value: this.translate.instant('adm.nbNiveaux', { n: niveaux.length }) },
    ];
    rows.push(this.createRow('cycle', cycle, 0, cells, niveaux.length, 'niveau', cycle.id));
    if (!this.isExpanded('cycle', cycle.id)) return;
    if (!niveaux.length) { rows.push(this.emptyRow('cycle', cycle.id, 1, 'adm.aucunNiveau')); return; }
    for (const niveau of niveaux) this.appendNiveauRows(niveau, rows);
  }

  private appendNiveauRows(niveau: AdministrationEntity & { montant_inscription?: number; id_serie: number | null }, rows: HierarchyTreeRow[]): void {
    const classes = this.children('classes', niveau.id);
    const serie = niveau.id_serie ? this.structure().series.find((item) => item.id === niveau.id_serie) : undefined;
    // « Inscription : {m} » seulement si le backend renvoie le montant, puis la série (si définie) et le nombre de classes
    const parts: string[] = [];
    if (typeof niveau.montant_inscription === 'number') parts.push(this.translate.instant('adm.inscriptionDe', { m: this.fcfa(niveau.montant_inscription) }));
    if (serie) parts.push(serie.libelle);
    parts.push(this.translate.instant('adm.nbClasses', { n: classes.length }));
    const cells: HierarchyTreeCell[] = [
      { kind: 'mono-small', value: String(niveau.code) },
      { kind: 'text-small', value: parts.join(' · ') },
    ];
    rows.push(this.createRow('niveau', niveau, 1, cells, classes.length, 'classe', niveau.id));
    if (!this.isExpanded('niveau', niveau.id)) return;
    if (!classes.length) { rows.push(this.emptyRow('niveau', niveau.id, 2, 'adm.aucuneClasse')); return; }
    for (const classe of classes) {
      const classeCells: HierarchyTreeCell[] = [{ kind: 'mono-small', value: String(classe.code) }, { kind: 'text-small', value: '' }];
      rows.push(this.createRow('classe', classe, 2, classeCells, 0));
    }
  }

  private entities(resource: StructureResource): AdministrationEntity[] {
    return this.structure()[resource];
  }

  private children<K extends 'cycles' | 'niveaux' | 'classes'>(resource: K, parentId: number): StructureData[K] {
    const list = this.structure()[resource] as AdministrationEntity[];
    return list.filter((item) => parentIdOf(item, resource) === parentId) as StructureData[K];
  }

  private createRow(kind: StructureKind, item: AdministrationEntity, depth: number, cells: HierarchyTreeCell[], childCount: number, addKind?: StructureKind, addParentId?: number): HierarchyTreeRow {
    const isSection = kind === 'section';
    const row: HierarchyTreeRow = {
      key: `${kind}:${item.id}`, kind, group: isSection, label: item.libelle,
      icon: isSection ? 'sitemap' : undefined,
      tagLabelKey: isSection ? undefined : LABEL[kind],
      tagStyle: kind === 'classe' ? 'secondary' : 'info',
      depth, cells, childCount, canEdit: this.can(`${kind}:modifier`),
      canDelete: this.can(`${kind}:supprimer`), expanded: this.isExpanded(kind, item.id),
    };
    if (addKind && this.can(`${addKind}:ajouter`)) {
      row.addKind = addKind;
      row.addKindLabel = `adm.aj.${addKind}`;
      row.addParentId = addParentId;
    }
    // Suppression bloquée pendant une année scolaire en cours : bouton désactivé + tooltip explicatif
    const year = this.schoolYear();
    if (row.canDelete && year) row.deleteReason = this.translate.instant('adm.supprAnneeEnCours', { a: year.libelle });
    return row;
  }

  private emptyRow(kind: StructureKind, id: number, depth: number, message: string): HierarchyTreeRow {
    return { key: `vide:${kind}:${id}`, kind: 'vide', group: false, label: '', depth, cells: [], childCount: 0, message, canEdit: false, canDelete: false, expanded: true };
  }

  private isExpanded(kind: StructureKind, id: number): boolean { return !this.collapsed().has(`${kind}:${id}`); }

  private fcfa(value: number): string {
    return Number(value).toLocaleString(this.translate.currentLang === 'en' ? 'en-US' : 'fr-FR') + ' FCFA';
  }

  can(permission: string): boolean {
    const user = this.user();
    return !!user && (user.is_super_admin || user.permissions.includes('*') || user.permissions.includes(permission));
  }

  reload(): void {
    this.operationError.set('');
    for (const resource of ['sections', 'cycles', 'niveaux', 'classes', 'series'] as const) this.store.dispatch(actions.loadAdministrationResource({ resource, force: true }));
  }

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
  collapseAll(): void { this.collapsed.set(new Set(this.structure().sections.map((section) => `section:${section.id}`))); }
  expandToNiveaux(): void { this.collapsed.set(new Set(this.structure().niveaux.map((niveau) => `niveau:${niveau.id}`))); }

  // Ouverture : en-tête (cascade à choisir), « + » d'une ligne (parents pré-remplis et verrouillés) ou modification
  openCreate(kind: StructureKind, parentId?: number): void {
    const ancestors = parentId === undefined ? {} : this.ancestorsOf(kind, parentId);
    this.formError.set('');
    this.draft.set({ kind, ...ancestors, code: '', libelle: '', montantInscription: 0, locked: parentId !== undefined });
  }

  openEdit(row: HierarchyTreeRow): void {
    const kind = row.kind as StructureKind;
    const resource = RESOURCE[kind];
    const id = Number(row.key.split(':')[1]);
    const item = this.entities(resource).find((entry) => Number(entry['id']) === id);
    if (!item) return;
    const parentId = parentIdOf(item, resource) ?? undefined;
    this.formError.set('');
    this.draft.set({
      kind, id,
      ...(parentId === undefined ? {} : this.ancestorsOf(kind, parentId)),
      code: String(item.code), libelle: String(item.libelle),
      montantInscription: Number(item['montant_inscription'] ?? 0),
      serieId: item['id_serie'] == null ? undefined : Number(item['id_serie']),
      locked: true,
    });
  }

  // Retrouve les ancêtres (section / cycle / niveau) depuis le parent direct fourni
  private ancestorsOf(kind: StructureKind, parentId: number): Partial<StructureDraft> {
    const data = this.structure();
    if (kind === 'cycle') return { sectionId: parentId };
    if (kind === 'niveau') return { cycleId: parentId, sectionId: data.cycles.find((cycle) => cycle.id === parentId)?.id_section };
    if (kind === 'classe') {
      const niveau = data.niveaux.find((item) => item.id === parentId);
      return { niveauId: parentId, cycleId: niveau?.id_cycle, sectionId: data.cycles.find((cycle) => cycle.id === niveau?.id_cycle)?.id_section };
    }
    return {};
  }

  parentChain(kind: StructureKind): StructureKind[] { return PARENT_CHAIN[kind]; }
  parentLabelKey(kind: StructureKind): string { return LABEL[kind]; }

  parentOptions(kind: StructureKind): AdministrationEntity[] {
    const data = this.structure();
    switch (kind) {
      case 'section': return data.sections;
      case 'cycle': return data.cycles.filter((cycle) => cycle.id_section === this.draft()?.sectionId);
      case 'niveau': return data.niveaux.filter((niveau) => niveau.id_cycle === this.draft()?.cycleId);
      default: return [];
    }
  }

  parentValue(kind: StructureKind): number | undefined {
    const draft = this.draft();
    if (!draft) return undefined;
    switch (kind) {
      case 'section': return draft.sectionId;
      case 'cycle': return draft.cycleId;
      case 'niveau': return draft.niveauId;
      default: return undefined;
    }
  }

  cascade(kind: StructureKind, value: string): void {
    const id = value ? Number(value) : undefined;
    this.draft.update((draft) => {
      if (!draft) return draft;
      if (kind === 'section') return { ...draft, sectionId: id, cycleId: undefined, niveauId: undefined };
      if (kind === 'cycle') return { ...draft, cycleId: id, niveauId: undefined };
      return { ...draft, niveauId: id };
    });
  }

  titleParams(draft: StructureDraft): Record<string, string> {
    return draft.id ? { l: draft.libelle } : { type: this.translate.instant(LABEL[draft.kind]).toLowerCase() };
  }

  updateDraft(field: 'code' | 'libelle' | 'montantInscription' | 'serieId', value: string | number | undefined): void {
    this.draft.update((draft) => draft ? { ...draft, [field]: value } : draft);
  }

  save(): void {
    const draft = this.draft();
    if (!draft) return;
    const chain = PARENT_CHAIN[draft.kind];
    const lastParent = chain.at(-1);
    const missing = chain.find((kind) => !this.parentValue(kind));
    if (missing) { this.formError.set(this.translate.instant('adm.errParent', { p: this.translate.instant(LABEL[missing]).toLowerCase() })); return; }
    const code = draft.code.trim().toUpperCase();
    if (!code || !draft.libelle.trim()) { this.formError.set(this.translate.instant('adm.errChamps')); return; }
    if (draft.kind === 'niveau' && Number(draft.montantInscription) < 0) { this.formError.set(this.translate.instant('adm.errMontant')); return; }
    const resource = RESOURCE[draft.kind];
    const duplicate = this.entities(resource).some((item) => item.id !== draft.id && String(item.code).toLowerCase() === code.toLowerCase());
    if (duplicate) { this.formError.set(this.translate.instant('adm.errCode', { c: code })); return; }
    const entity: Record<string, unknown> = { code, libelle: draft.libelle.trim().toUpperCase() };
    if (draft.kind === 'niveau') entity['montant_inscription'] = Number(draft.montantInscription ?? 0);
    const requestId = crypto.randomUUID();
    this.activeRequestId.set(requestId);
    this.formError.set('');
    this.saving.set(true);
    this.store.dispatch(actions.saveAdministrationEntity({
      resource,
      id: draft.id,
      entity,
      parentId: lastParent === undefined ? undefined : this.parentValue(lastParent),
      serieId: draft.kind === 'niveau' ? draft.serieId : undefined,
      requestId,
    }));
  }

  // Toast de succès (ajout / modification) : même message que la maquette « <libellé> · <code> »
  private notifySaved(resource: AdministrationResource, entity: Record<string, unknown>): void {
    const draft = this.draft();
    if (!draft) return;
    const type = this.translate.instant(RESOURCE_LABEL[resource] ?? 'adm.structure');
    const title = this.translate.instant(draft.id ? 'adm.structModifie' : 'adm.structAjoute', { type });
    this.toast.success(title, `${String(entity['libelle'] ?? '')} · ${String(entity['code'] ?? '')}`);
  }

  askDelete(row: HierarchyTreeRow): void {
    this.operationError.set('');
    this.deleting.set(row);
  }

  readonly deleteDetail = computed(() => {
    const row = this.deleting();
    if (!row) return '';
    const kind = row.kind as StructureKind;
    const id = Number(row.key.split(':')[1]);
    const data = this.structure();
    let cycleIds: number[] = [];
    if (kind === 'section') cycleIds = data.cycles.filter((cycle) => cycle.id_section === id).map((cycle) => cycle.id);
    else if (kind === 'cycle') cycleIds = [id];
    const niveauIds = kind === 'niveau' ? [id] : data.niveaux.filter((niveau) => cycleIds.includes(niveau.id_cycle)).map((niveau) => niveau.id);
    const classeCount = data.classes.filter((classe) => niveauIds.includes(classe.id_niveau)).length;
    const parts = [
      cycleIds.length ? this.translate.instant('adm.nbCycles', { n: cycleIds.length }) : '',
      kind !== 'classe' && niveauIds.length ? this.translate.instant('adm.nbNiveaux', { n: niveauIds.length }) : '',
      kind !== 'classe' && classeCount ? this.translate.instant('adm.nbClasses', { n: classeCount }) : '',
    ].filter(Boolean);
    return parts.length ? this.translate.instant('adm.supprCascade', { e: parts.join(', ') }) : '';
  });

  confirmDelete(): void {
    const row = this.deleting();
    if (!row) return;
    const requestId = crypto.randomUUID();
    this.deleteRequestId.set(requestId);
    this.store.dispatch(actions.deleteAdministrationEntity({ resource: RESOURCE[row.kind as StructureKind], id: Number(row.key.split(':')[1]), requestId }));
  }

  closeDialog(): void { this.draft.set(null); }
}
