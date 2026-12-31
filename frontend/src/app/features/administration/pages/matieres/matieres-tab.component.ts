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
import { Bareme, Cycle, EntityPayload, GroupeMatiereEvalue, MatiereEvalue, Niveau } from '../../data-access/administration.models';

// Préfixe des clés de repli (comme la maquette) : « gme:<id> ».
const GROUPE_PREFIX = 'gme';
// Décalage (px) des matières sous leur groupe (comme la maquette).
const INDENTATION = 34;
const TYPES_MATIERE = ['Ecrite', 'Orale', 'Pratique'] as const;
type TypeMatiere = typeof TYPES_MATIERE[number];

interface GroupeDraft { id?: number; code: string; libelle: string; }
interface MatiereDraft {
  id?: number;
  groupeId?: number;
  code: string;
  libelle: string;
  type: TypeMatiere;
  coef: string;
  baremeId?: number;
  lockedGroupe: boolean;
}
interface Deletion { kind: 'groupe' | 'matiere'; id: number; libelle: string; }
type SaveResult = ReturnType<typeof actions.saveAdministrationEntitySuccess> | ReturnType<typeof actions.saveAdministrationEntityFailure>;

@Component({
  selector: 'app-matieres-tab',
  standalone: true,
  imports: [TranslateModule, HierarchyTreeComponent, ConfirmDialogComponent, SkeletonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './matieres-tab.component.html',
})
export class MatieresTabComponent {
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly translate = inject(TranslateService);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly user = this.store.selectSignal(selectUser);
  // Année scolaire en cours (non clôturée) : la suppression y est interdite (comme la maquette).
  private readonly schoolYear = signal<SchoolYearInformation | null>(null);
  private readonly groupeResource = this.store.selectSignal(selectAdministrationResource('groupesMatiereEvalue'));
  private readonly niveauResource = this.store.selectSignal(selectAdministrationResource('niveaux'));
  private readonly cycleResource = this.store.selectSignal(selectAdministrationResource('cycles'));
  private readonly baremeResource = this.store.selectSignal(selectAdministrationResource('baremes'));

  readonly columns = ['c.matiere', 'adm.typeMatiere', 'bul.coef', 'notes.bareme'];
  readonly emptyMessage = 'adm.aucunGroupeNiveau';
  readonly indentation = INDENTATION;
  readonly types = TYPES_MATIERE;

  readonly niveaux = computed(() => this.niveauResource().entities as Niveau[]);
  readonly cycles = computed(() => this.cycleResource().entities as Cycle[]);
  readonly baremes = computed(() => this.baremeResource().entities as Bareme[]);
  readonly allGroupes = computed(() => this.groupeResource().entities as GroupeMatiereEvalue[]);

  private readonly niveauOverride = signal<number | null>(null);
  readonly selectedNiveauId = computed(() => {
    const niveaux = this.niveaux();
    const requested = this.niveauOverride();
    return (niveaux.find((niveau) => niveau.id === requested) ?? niveaux[0])?.id ?? null;
  });
  readonly currentNiveau = computed(() => this.niveaux().find((niveau) => niveau.id === this.selectedNiveauId()) ?? null);
  readonly groupes = computed(() => this.allGroupes().filter((groupe) => groupe.id_niveau === this.selectedNiveauId()));
  readonly emptyMessageParams = computed(() => ({ n: String(this.currentNiveau()?.libelle ?? '') }));
  readonly loading = computed(() => this.groupeResource().loading || this.niveauResource().loading
    || this.cycleResource().loading || this.baremeResource().loading);
  readonly error = computed(() => [this.groupeResource().error, this.niveauResource().error,
    this.cycleResource().error, this.baremeResource().error].find(Boolean) ?? null);
  readonly canAddGroupe = computed(() => this.can('groupe_matiere_evalue:ajouter'));
  readonly canAddMatiere = computed(() => this.can('matiere_evalue:ajouter'));

  readonly collapsed = signal<ReadonlySet<string>>(new Set());
  readonly groupeDraft = signal<GroupeDraft | null>(null);
  readonly matiereDraft = signal<MatiereDraft | null>(null);
  readonly deleting = signal<Deletion | null>(null);
  readonly deleteMessage = computed(() => {
    const entry = this.deleting();
    if (!entry) return { key: '', params: {} };
    return entry.kind === 'matiere'
      ? { key: 'adm.confirmerSuppressionMatiere', params: { m: entry.libelle } }
      : { key: 'adm.confirmerSuppressionGroupeEv', params: { g: entry.libelle } };
  });
  readonly formError = signal('');
  readonly operationError = signal('');
  readonly saving = signal(false);
  private activeRequestId = '';
  private deleteRequestId = '';

  // Groupes repliables : ligne de groupe (icône dossier + code + nb matières + total coef) puis matières indentées.
  readonly rows = computed<HierarchyTreeRow[]>(() => {
    const rows: HierarchyTreeRow[] = [];
    for (const groupe of this.groupes()) {
      const matieres = groupe.matiere_evalues ?? [];
      const key = this.key(groupe.id);
      rows.push(this.groupeRow(groupe, matieres, key));
      if (this.collapsed().has(key)) continue;
      rows.push(...this.matiereRows(matieres, key));
    }
    return rows;
  });

  constructor() {
    for (const resource of ['groupesMatiereEvalue', 'niveaux', 'cycles', 'baremes'] as const) {
      this.store.dispatch(actions.loadAdministrationResource({ resource }));
    }
    this.authService.schoolYear().pipe(catchError(() => of(null)), takeUntilDestroyed()).subscribe((year) => this.schoolYear.set(year));
    this.actions$.pipe(ofType(actions.saveAdministrationEntitySuccess, actions.saveAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => this.handleSaveResult(result));
    this.actions$.pipe(ofType(actions.deleteAdministrationEntitySuccess), takeUntilDestroyed()).subscribe((result) => this.handleDeleteSuccess(result));
    this.actions$.pipe(ofType(actions.deleteAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => this.handleDeleteFailure(result));
  }

  private key(groupeId: number): string { return `${GROUPE_PREFIX}:${groupeId}`; }

  private allMatieres(): MatiereEvalue[] {
    return this.allGroupes().flatMap((groupe) => groupe.matiere_evalues ?? []);
  }

  private groupeRow(groupe: GroupeMatiereEvalue, matieres: MatiereEvalue[], key: string): HierarchyTreeRow {
    const totalCoef = matieres.reduce((sum, matiere) => sum + (matiere.coefficient ?? 0), 0);
    const row: HierarchyTreeRow = {
      key, kind: 'groupe', group: true, label: String(groupe.libelle), icon: 'folder',
      inlineDetail: `· ${String(groupe.code)}`,
      depth: 0,
      cells: [
        { kind: 'text-small', value: this.translate.instant('adm.nbMatieres', { n: matieres.length }) },
        { kind: 'text-small', value: this.translate.instant('adm.totalCoef', { n: totalCoef }) },
        { kind: 'text-small', value: '' },
      ],
      childCount: matieres.length,
      canEdit: this.can('groupe_matiere_evalue:modifier'),
      canDelete: this.can('groupe_matiere_evalue:supprimer'),
      deleteReason: this.deleteReason(),
      expanded: !this.collapsed().has(key),
    };
    if (this.can('matiere_evalue:ajouter')) { row.addKind = 'matiereEvalue'; row.addKindLabel = 'c.matiere'; row.addParentId = groupe.id; }
    return row;
  }

  private matiereRows(matieres: MatiereEvalue[], groupKey: string): HierarchyTreeRow[] {
    if (!matieres.length) {
      return [{ key: `vide:${groupKey}`, kind: 'vide', group: false, label: '', depth: 1, cells: [], childCount: 0, message: 'adm.groupeVide', canEdit: false, canDelete: false, expanded: true }];
    }
    return matieres.map((matiere) => ({
      key: `matiereEvalue:${matiere.id}`, kind: 'matiereEvalue', group: false, label: String(matiere.libelle),
      inlineCode: String(matiere.code), depth: 1,
      cells: [
        { kind: 'tag', value: this.translate.instant(`adm.type.${matiere.type || 'Ecrite'}`), tagStyle: 'secondary' },
        { kind: 'mono', value: matiere.coefficient === null || matiere.coefficient === undefined ? '-' : String(matiere.coefficient) },
        { kind: 'tag', value: this.baremeLibelle(matiere.id_bareme), tagStyle: matiere.id_bareme === 1 ? 'info' : 'warn' },
      ],
      childCount: 0,
      canEdit: this.can('matiere_evalue:modifier'),
      canDelete: this.can('matiere_evalue:supprimer'),
      deleteReason: this.deleteReason(),
      expanded: true,
    }));
  }

  private handleSaveResult(result: SaveResult): void {
    if (result.requestId !== this.activeRequestId) return;
    this.saving.set(false);
    if ('error' in result) { this.formError.set(result.error); return; }
    if (result.resource === 'groupesMatiereEvalue') this.onGroupeSaved(result.entity);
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
    if (draft && !draft.id) this.expand(draft.groupeId);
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

  private deleteReason(): string | undefined {
    const year = this.schoolYear();
    return year ? this.translate.instant('adm.supprAnneeEnCours', { a: year.libelle }) : undefined;
  }

  private baremeLibelle(baremeId: number): string {
    return String(this.baremes().find((bareme) => bareme.id === baremeId)?.libelle ?? '');
  }

  can(permission: string): boolean {
    const user = this.user();
    return !!user && (user.is_super_admin || user.permissions.includes('*') || user.permissions.includes(permission));
  }

  niveauLabel(niveau: Niveau): string {
    const cycle = this.cycles().find((item) => item.id === niveau.id_cycle)?.libelle ?? '';
    return `${niveau.libelle} · ${cycle}`;
  }

  baremeOptionLabel(bareme: Bareme): string {
    return `${bareme.libelle} (${this.translate.instant('adm.noteMax')} ${bareme.valeur_max})`;
  }

  onNiveauChange(value: string): void {
    this.niveauOverride.set(value ? Number(value) : null);
    this.collapsed.set(new Set());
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
  openCreateGroupe(): void { this.formError.set(''); this.groupeDraft.set({ code: '', libelle: '' }); }

  openEditGroupe(row: HierarchyTreeRow): void {
    const groupe = this.allGroupes().find((item) => item.id === this.idOf(row));
    if (!groupe) return;
    this.formError.set('');
    this.groupeDraft.set({ id: groupe.id, code: String(groupe.code), libelle: String(groupe.libelle) });
  }

  openCreateMatiere(groupeId?: number): void {
    this.formError.set('');
    this.matiereDraft.set({
      groupeId, code: '', libelle: '', type: 'Ecrite', coef: '',
      baremeId: this.baremes()[0]?.id, lockedGroupe: groupeId !== undefined,
    });
    this.expand(groupeId);
  }

  openEditMatiere(row: HierarchyTreeRow): void {
    const id = this.idOf(row);
    for (const groupe of this.allGroupes()) {
      const matiere = (groupe.matiere_evalues ?? []).find((item) => item.id === id);
      if (!matiere) continue;
      this.formError.set('');
      // Le backend ne déplace pas une matière évaluée : le groupe reste figé en modification.
      this.matiereDraft.set({
        id: matiere.id, groupeId: groupe.id, code: String(matiere.code), libelle: String(matiere.libelle),
        type: (TYPES_MATIERE as readonly string[]).includes(matiere.type) ? matiere.type as TypeMatiere : 'Ecrite',
        coef: matiere.coefficient === null || matiere.coefficient === undefined ? '' : String(matiere.coefficient),
        baremeId: matiere.id_bareme, lockedGroupe: true,
      });
      return;
    }
  }

  // Édition d'une ligne de l'arbre (groupe ou matière évaluée)
  onEdit(row: HierarchyTreeRow): void {
    if (row.kind === 'groupe') this.openEditGroupe(row);
    else if (row.kind === 'matiereEvalue') this.openEditMatiere(row);
  }

  closeDialogs(): void { this.groupeDraft.set(null); this.matiereDraft.set(null); }

  updateGroupe(field: 'code' | 'libelle', value: string): void {
    this.groupeDraft.update((draft) => draft ? { ...draft, [field]: value } : draft);
  }

  updateMatiere(field: 'code' | 'libelle' | 'type' | 'coef', value: string): void {
    this.matiereDraft.update((draft) => draft ? { ...draft, [field]: value } : draft);
  }

  updateMatiereGroupe(value: string): void {
    this.matiereDraft.update((draft) => draft ? { ...draft, groupeId: value ? Number(value) : undefined } : draft);
  }

  updateMatiereBareme(value: string): void {
    this.matiereDraft.update((draft) => draft ? { ...draft, baremeId: value ? Number(value) : undefined } : draft);
  }

  groupeTitleParams(draft: GroupeDraft): Record<string, string> { return { g: draft.libelle }; }
  matiereTitleParams(draft: MatiereDraft): Record<string, string> { return { m: draft.libelle }; }

  saveGroupe(): void {
    const draft = this.groupeDraft();
    if (!draft) return;
    const code = draft.code.trim().toUpperCase();
    const libelle = draft.libelle.trim().toUpperCase();
    const error = this.validateGroupe(draft, code, libelle);
    if (error) { this.formError.set(error); return; }
    this.activeRequestId = crypto.randomUUID();
    this.formError.set('');
    this.saving.set(true);
    this.store.dispatch(actions.saveAdministrationEntity({
      resource: 'groupesMatiereEvalue', id: draft.id, entity: { code, libelle },
      parentId: this.selectedNiveauId() ?? undefined, requestId: this.activeRequestId,
    }));
  }

  private validateGroupe(draft: GroupeDraft, code: string, libelle: string): string {
    if (!code || !libelle) return this.translate.instant('adm.errChamps');
    if (this.allGroupes().some((groupe) => groupe.id !== draft.id && String(groupe.code).toLowerCase() === code.toLowerCase())) {
      return this.translate.instant('adm.errCode', { c: code });
    }
    return '';
  }

  private parseCoef(raw: string): number | null | undefined {
    const value = raw.trim();
    if (!value) return null;
    const coef = Number(value);
    return Number.isInteger(coef) && coef >= 0 ? coef : undefined;
  }

  private validateMatiere(draft: MatiereDraft, code: string, libelle: string, coef: number | null | undefined): string {
    if (draft.groupeId === undefined) return this.translate.instant('adm.errGroupeObligatoire');
    if (!code || !libelle || draft.baremeId === undefined) return this.translate.instant('adm.errChamps');
    if (coef === undefined) return this.translate.instant('adm.errCoef');
    if (this.allMatieres().some((item) => item.id !== draft.id && String(item.code).toLowerCase() === code.toLowerCase())) {
      return this.translate.instant('adm.errCode', { c: code });
    }
    return '';
  }

  saveMatiere(): void {
    const draft = this.matiereDraft();
    if (!draft) return;
    const code = draft.code.trim().toUpperCase();
    const libelle = draft.libelle.trim().toUpperCase();
    const coef = this.parseCoef(draft.coef);
    const error = this.validateMatiere(draft, code, libelle, coef);
    if (error) { this.formError.set(error); return; }
    this.activeRequestId = crypto.randomUUID();
    this.formError.set('');
    this.saving.set(true);
    const entity: Record<string, unknown> = { code, libelle, type: draft.type, coefficient: coef };
    if (draft.id !== undefined) entity['id_bareme'] = draft.baremeId;
    this.store.dispatch(actions.saveAdministrationEntity({
      resource: 'matieresEvaluees', id: draft.id, entity,
      parentId: draft.groupeId, baremeId: draft.baremeId, requestId: this.activeRequestId,
    }));
  }

  askDelete(row: HierarchyTreeRow): void {
    this.operationError.set('');
    if (row.kind !== 'groupe' && row.kind !== 'matiereEvalue') return;
    this.deleting.set({ kind: row.kind === 'groupe' ? 'groupe' : 'matiere', id: this.idOf(row), libelle: row.label });
  }

  confirmDelete(): void {
    const entry = this.deleting();
    if (!entry) return;
    this.deleteRequestId = crypto.randomUUID();
    this.store.dispatch(actions.deleteAdministrationEntity({
      resource: entry.kind === 'groupe' ? 'groupesMatiereEvalue' : 'matieresEvaluees',
      id: entry.id, requestId: this.deleteRequestId,
    }));
  }

  reload(): void {
    this.operationError.set('');
    for (const resource of ['groupesMatiereEvalue', 'niveaux', 'cycles', 'baremes'] as const) {
      this.store.dispatch(actions.loadAdministrationResource({ resource, force: true }));
    }
  }

  private idOf(row: HierarchyTreeRow): number { return Number(row.key.split(':').at(-1)); }

  private expand(groupeId?: number): void {
    if (groupeId === undefined) return;
    const next = new Set(this.collapsed());
    next.delete(this.key(groupeId));
    this.collapsed.set(next);
  }
}
