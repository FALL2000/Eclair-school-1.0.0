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
import { HierarchyTreeComponent, HierarchyTreeRow } from '../../../../shared/ui/hierarchy-tree/hierarchy-tree.component';
import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import * as actions from '../../data-access/administration.actions';
import { selectAdministrationResource } from '../../data-access/administration.selectors';
import { EntityPayload, GroupeMatiere, Matiere } from '../../data-access/administration.models';

// Préfixe des clés de repli (comme la maquette) : « gm:<id> ».
const GROUPE_PREFIX = 'gm';
// Décalage (px) des matières sous leur groupe (comme la maquette).
const INDENTATION = 34;

interface GroupeDraft { id?: number; libelle: string; }
interface MatiereDraft { id?: number; groupeId?: number; code: string; libelle: string; lockedGroupe: boolean; }
interface Deletion { kind: 'groupe' | 'matiere'; id: number; libelle: string; }
type SaveResult = ReturnType<typeof actions.saveAdministrationEntitySuccess> | ReturnType<typeof actions.saveAdministrationEntityFailure>;

@Component({
  selector: 'app-matieres-ens-tab',
  standalone: true,
  imports: [TranslateModule, HierarchyTreeComponent, ConfirmDialogComponent, SkeletonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './matieres-ens-tab.component.html',
})
export class MatieresEnsTabComponent {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly translate = inject(TranslateService);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly user = this.store.selectSignal(selectUser);
  // Année scolaire en cours (non clôturée) : la suppression y est interdite (comme la maquette).
  private readonly schoolYear = signal<SchoolYearInformation | null>(null);
  private readonly groupeResource = this.store.selectSignal(selectAdministrationResource('groupesMatiere'));

  // Le tableau ne montre que la matière et les actions (le backend ne fournit pas le nombre d'enseignants ici).
  readonly columns = ['c.matiere'];
  readonly emptyMessage = 'adm.aucunGroupeMatiere';
  readonly indentation = INDENTATION;
  readonly groupes = computed(() => this.groupeResource().entities as GroupeMatiere[]);
  readonly loading = computed(() => this.groupeResource().loading);
  readonly error = computed(() => this.groupeResource().error);
  readonly canAddGroupe = computed(() => this.can('groupe_matiere:ajouter'));
  readonly canAddMatiere = computed(() => this.can('matiere:ajouter'));

  readonly collapsed = signal<ReadonlySet<string>>(new Set());
  readonly groupeDraft = signal<GroupeDraft | null>(null);
  readonly matiereDraft = signal<MatiereDraft | null>(null);
  readonly deleting = signal<Deletion | null>(null);
  readonly deleteMessage = computed(() => {
    const entry = this.deleting();
    if (!entry) return { key: '', params: {} };
    if (entry.kind === 'matiere') return { key: 'adm.confirmerSuppressionMatiere', params: { m: entry.libelle } };
    const count = (this.groupes().find((item) => item.id === entry.id)?.matieres ?? []).length;
    if (count) return { key: 'adm.confirmerSuppressionGroupeAvecMatieres', params: { g: entry.libelle, n: count } };
    return { key: 'adm.confirmerSuppressionGroupe', params: { g: entry.libelle } };
  });
  readonly formError = signal('');
  readonly operationError = signal('');
  readonly saving = signal(false);
  private activeRequestId = '';
  private deleteRequestId = '';

  // Groupes repliables : ligne de groupe (icône dossier + nombre de matières) puis matières indentées.
  readonly rows = computed<HierarchyTreeRow[]>(() => {
    const rows: HierarchyTreeRow[] = [];
    for (const groupe of this.groupes()) {
      const matieres = groupe.matieres ?? [];
      const key = this.key(groupe.id);
      rows.push(this.groupeRow(groupe, matieres, key));
      if (this.collapsed().has(key)) continue;
      rows.push(...this.matiereRows(matieres, key));
    }
    return rows;
  });

  constructor() {
    this.store.dispatch(actions.loadAdministrationResource({ resource: 'groupesMatiere' }));
    this.authService.schoolYear().pipe(catchError(() => of(null)), takeUntilDestroyed()).subscribe((year) => this.schoolYear.set(year));
    this.actions$.pipe(ofType(actions.saveAdministrationEntitySuccess, actions.saveAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => this.handleSaveResult(result));
    this.actions$.pipe(ofType(actions.deleteAdministrationEntitySuccess), takeUntilDestroyed()).subscribe((result) => this.handleDeleteSuccess(result));
    this.actions$.pipe(ofType(actions.deleteAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => this.handleDeleteFailure(result));
  }

  private key(groupeId: number): string { return `${GROUPE_PREFIX}:${groupeId}`; }

  private groupeRow(groupe: GroupeMatiere, matieres: Matiere[], key: string): HierarchyTreeRow {
    const row: HierarchyTreeRow = {
      key, kind: 'groupe', group: true, label: String(groupe.libelle), icon: 'folder',
      inlineDetail: this.translate.instant('adm.nbMatieres', { n: matieres.length }),
      depth: 0, cells: [], childCount: matieres.length,
      canEdit: this.can('groupe_matiere:modifier'), canDelete: this.can('groupe_matiere:supprimer'),
      deleteReason: this.groupeDeleteReason(), expanded: !this.collapsed().has(key),
    };
    if (this.can('matiere:ajouter')) { row.addKind = 'matiere'; row.addKindLabel = 'c.matiere'; row.addParentId = groupe.id; }
    return row;
  }

  private matiereRows(matieres: Matiere[], groupKey: string): HierarchyTreeRow[] {
    if (!matieres.length) {
      return [{ key: `vide:${groupKey}`, kind: 'vide', group: false, label: '', depth: 1, cells: [], childCount: 0, message: 'adm.groupeVide', canEdit: false, canDelete: false, expanded: true }];
    }
    return matieres.map((matiere) => ({
      key: `matiere:${matiere.id}`, kind: 'matiere', group: false, label: String(matiere.libelle),
      inlineCode: String(matiere.code), depth: 1, cells: [], childCount: 0,
      canEdit: this.can('matiere:modifier'), canDelete: this.can('matiere:supprimer'),
      deleteReason: this.matiereDeleteReason(), expanded: true,
    }));
  }

  private handleSaveResult(result: SaveResult): void {
    if (result.requestId !== this.activeRequestId) return;
    this.saving.set(false);
    if ('error' in result) { this.formError.set(result.error); return; }
    if (result.resource === 'groupesMatiere') this.onGroupeSaved(result.entity);
    else this.onMatiereSaved(result.entity);
  }

  private onGroupeSaved(entity: EntityPayload['entity']): void {
    const draft = this.groupeDraft();
    this.toast.success(this.translate.instant(draft?.id ? 'adm.groupeModifie' : 'adm.groupeAjoute'), String(entity['libelle'] ?? ''));
    this.groupeDraft.set(null);
  }

  private onMatiereSaved(entity: EntityPayload['entity']): void {
    const draft = this.matiereDraft();
    this.toast.success(this.translate.instant(draft?.id ? 'adm.matiereModifiee' : 'adm.matiereAjoutee'), `${String(entity['code'] ?? '')} · ${String(entity['libelle'] ?? '')}`);
    this.matiereDraft.set(null);
  }

  private handleDeleteSuccess(result: ReturnType<typeof actions.deleteAdministrationEntitySuccess>): void {
    if (result.requestId !== this.deleteRequestId) return;
    const entry = this.deleting();
    this.deleting.set(null);
    this.operationError.set('');
    if (entry) this.toast.success(this.translate.instant(entry.kind === 'groupe' ? 'adm.groupeSupprime' : 'adm.matiereSupprimee'), entry.libelle);
  }

  private handleDeleteFailure(result: ReturnType<typeof actions.deleteAdministrationEntityFailure>): void {
    if (result.requestId !== this.deleteRequestId) return;
    this.deleting.set(null);
    this.operationError.set(result.error);
  }

  private groupeDeleteReason(): string | undefined {
    const year = this.schoolYear();
    return year ? this.translate.instant('adm.supprAnneeEnCours', { a: year.libelle }) : undefined;
  }

  private matiereDeleteReason(): string | undefined {
    const year = this.schoolYear();
    return year ? this.translate.instant('adm.supprAnneeEnCours', { a: year.libelle }) : undefined;
  }

  can(permission: string): boolean {
    const user = this.user();
    return !!user && (user.is_super_admin || user.permissions.includes('*') || user.permissions.includes(permission));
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
  collapseAll(): void { this.collapsed.set(new Set(this.groupes().map((groupe) => this.key(groupe.id)))); }

  // Ouverture : en-tête ou « + » d'une ligne (groupe pré-rempli et verrouillé)
  openCreateGroupe(): void { this.formError.set(''); this.groupeDraft.set({ libelle: '' }); }

  openEditGroupe(row: HierarchyTreeRow): void {
    const groupe = this.groupes().find((item) => item.id === this.idOf(row));
    if (!groupe) return;
    this.formError.set('');
    this.groupeDraft.set({ id: groupe.id, libelle: String(groupe.libelle) });
  }

  openCreateMatiere(groupeId?: number): void {
    this.formError.set('');
    this.matiereDraft.set({ groupeId, code: '', libelle: '', lockedGroupe: groupeId !== undefined });
    this.expand(groupeId);
  }

  openEditMatiere(row: HierarchyTreeRow): void {
    const id = this.idOf(row);
    for (const groupe of this.groupes()) {
      const matiere = (groupe.matieres ?? []).find((item) => item.id === id);
      if (!matiere) continue;
      this.formError.set('');
      // Le backend ne déplace pas une matière : le groupe reste figé en modification.
      this.matiereDraft.set({ id: matiere.id, groupeId: groupe.id, code: String(matiere.code), libelle: String(matiere.libelle), lockedGroupe: true });
      return;
    }
  }

  // Édition d'une ligne de l'arbre (groupe ou matière)
  onEdit(row: HierarchyTreeRow): void {
    if (row.kind === 'groupe') this.openEditGroupe(row);
    else if (row.kind === 'matiere') this.openEditMatiere(row);
  }

  closeDialogs(): void { this.groupeDraft.set(null); this.matiereDraft.set(null); }

  updateGroupe(libelle: string): void { this.groupeDraft.update((draft) => draft ? { ...draft, libelle } : draft); }

  updateMatiere(field: 'code' | 'libelle', value: string): void {
    this.matiereDraft.update((draft) => draft ? { ...draft, [field]: value } : draft);
  }

  updateMatiereGroupe(value: string): void {
    this.matiereDraft.update((draft) => draft ? { ...draft, groupeId: value ? Number(value) : undefined } : draft);
  }

  groupeTitleParams(draft: GroupeDraft): Record<string, string> { return { g: draft.libelle }; }
  matiereTitleParams(draft: MatiereDraft): Record<string, string> { return { m: draft.libelle }; }

  saveGroupe(): void {
    const draft = this.groupeDraft();
    if (!draft) return;
    const libelle = draft.libelle.trim().toUpperCase();
    if (!libelle) { this.formError.set(this.translate.instant('adm.errLibelleObligatoire')); return; }
    const duplicate = this.groupes().some((groupe) => groupe.id !== draft.id && String(groupe.libelle).toLowerCase() === libelle.toLowerCase());
    if (duplicate) { this.formError.set(this.translate.instant('adm.errLibelleGroupe', { l: libelle })); return; }
    this.activeRequestId = crypto.randomUUID();
    this.formError.set('');
    this.saving.set(true);
    this.store.dispatch(actions.saveAdministrationEntity({ resource: 'groupesMatiere', id: draft.id, entity: { libelle }, requestId: this.activeRequestId }));
  }

  saveMatiere(): void {
    const draft = this.matiereDraft();
    if (!draft) return;
    const code = draft.code.trim().toUpperCase();
    const libelle = draft.libelle.trim().toUpperCase();
    if (draft.groupeId === undefined) { this.formError.set(this.translate.instant('adm.errGroupeObligatoire')); return; }
    if (!code || !libelle) { this.formError.set(this.translate.instant('adm.errChamps')); return; }
    const matieres = this.groupes().flatMap((groupe) => groupe.matieres ?? []);
    if (matieres.some((item) => item.id !== draft.id && String(item.code).toLowerCase() === code.toLowerCase())) {
      this.formError.set(this.translate.instant('adm.errCode', { c: code })); return;
    }
    if (matieres.some((item) => item.id !== draft.id && String(item.libelle).toLowerCase() === libelle.toLowerCase())) {
      this.formError.set(this.translate.instant('adm.errLibelleMatiere', { l: libelle })); return;
    }
    this.activeRequestId = crypto.randomUUID();
    this.formError.set('');
    this.saving.set(true);
    this.store.dispatch(actions.saveAdministrationEntity({ resource: 'matieres', id: draft.id, entity: { code, libelle }, parentId: draft.groupeId, requestId: this.activeRequestId }));
  }

  askDelete(row: HierarchyTreeRow): void {
    this.operationError.set('');
    if (row.kind !== 'groupe' && row.kind !== 'matiere') return;
    this.deleting.set({ kind: row.kind, id: this.idOf(row), libelle: row.label });
  }

  confirmDelete(): void {
    const entry = this.deleting();
    if (!entry) return;
    this.deleteRequestId = crypto.randomUUID();
    this.store.dispatch(actions.deleteAdministrationEntity({
      resource: entry.kind === 'groupe' ? 'groupesMatiere' : 'matieres', id: entry.id, requestId: this.deleteRequestId,
    }));
  }

  reload(): void {
    this.operationError.set('');
    this.store.dispatch(actions.loadAdministrationResource({ resource: 'groupesMatiere', force: true }));
  }

  private idOf(row: HierarchyTreeRow): number { return Number(row.key.split(':').at(-1)); }

  private expand(groupeId?: number): void {
    if (groupeId === undefined) return;
    const next = new Set(this.collapsed());
    next.delete(this.key(groupeId));
    this.collapsed.set(next);
  }
}
