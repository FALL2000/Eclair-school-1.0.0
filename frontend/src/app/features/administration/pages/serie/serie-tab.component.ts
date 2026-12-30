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
import { DataTableAction, DataTableComponent, DataTableRow } from '../../../../shared/ui/data-table/data-table.component';
import { ConfirmDialogComponent } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import * as actions from '../../data-access/administration.actions';
import { selectAdministrationResource } from '../../data-access/administration.selectors';
import { Niveau, Serie } from '../../data-access/administration.models';

interface SerieDraft { id?: number; code: string; libelle: string; }

@Component({
  selector: 'app-serie-tab',
  standalone: true,
  imports: [TranslateModule, DataTableComponent, ConfirmDialogComponent, SkeletonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './serie-tab.component.html',
})
export class SerieTabComponent {
  private readonly store = inject(Store);
  private readonly translate = inject(TranslateService);
  private readonly actions$ = inject(Actions);
  private readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly user = this.store.selectSignal(selectUser);
  // Année scolaire en cours (non clôturée) : la suppression y est interdite (comme la maquette).
  private readonly schoolYear = signal<SchoolYearInformation | null>(null);
  private readonly seriesResource = this.store.selectSignal(selectAdministrationResource('series'));
  private readonly niveauxResource = this.store.selectSignal(selectAdministrationResource('niveaux'));

  readonly columns = ['c.code', 'c.libelle', 'adm.niveauxSerie'];
  readonly emptyMessage = 'adm.aucuneSerieListe';
  readonly series = computed(() => this.seriesResource().entities as Serie[]);
  readonly niveaux = computed(() => this.niveauxResource().entities as Niveau[]);
  readonly loading = computed(() => this.seriesResource().loading);
  readonly error = computed(() => this.seriesResource().error);
  readonly canAdd = computed(() => this.can('serie:ajouter'));

  readonly draft = signal<SerieDraft | null>(null);
  readonly deleting = signal<Serie | null>(null);
  readonly formError = signal('');
  readonly operationError = signal('');
  readonly saving = signal(false);
  private activeRequestId = '';
  private deleteRequestId = '';

  // Colonnes : code (mono), libellé (gras), niveaux qui l'utilisent (tags) — cf. maquette.
  readonly rows = computed<DataTableRow[]>(() => this.series().map((serie) => ({
    id: serie.id,
    cells: [
      { kind: 'mono', value: String(serie.code) },
      { kind: 'strong', value: String(serie.libelle) },
      { kind: 'tags', values: this.niveaux().filter((niveau) => niveau.id_serie === serie.id).map((niveau) => String(niveau.libelle)) },
    ],
    actions: this.rowActions(),
  })));

  // Détail de confirmation : une série supprimée est retirée de ses niveaux (jamais supprimés).
  readonly deleteDetail = computed(() => {
    const serie = this.deleting();
    if (!serie) return '';
    const names = this.niveaux().filter((niveau) => niveau.id_serie === serie.id).map((niveau) => String(niveau.libelle));
    return names.length ? this.translate.instant('adm.supprSerieNiveaux', { n: names.join(', ') }) : '';
  });

  constructor() {
    this.actions$.pipe(ofType(actions.saveAdministrationEntitySuccess, actions.saveAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId !== this.activeRequestId) return;
      this.saving.set(false);
      if ('error' in result) {
        this.formError.set(result.error);
      } else {
        this.notifySaved(result.entity);
        this.draft.set(null);
      }
    });
    this.actions$.pipe(ofType(actions.deleteAdministrationEntitySuccess), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId !== this.deleteRequestId) return;
      const serie = this.deleting();
      this.deleting.set(null);
      this.operationError.set('');
      this.toast.success(this.translate.instant('adm.structSupprime'), serie?.libelle ?? '');
    });
    this.actions$.pipe(ofType(actions.deleteAdministrationEntityFailure), takeUntilDestroyed()).subscribe((result) => {
      if (result.requestId !== this.deleteRequestId) return;
      this.deleting.set(null);
      this.operationError.set(result.error);
    });
    this.store.dispatch(actions.loadAdministrationResource({ resource: 'series' }));
    this.store.dispatch(actions.loadAdministrationResource({ resource: 'niveaux' }));
    this.authService.schoolYear().pipe(catchError(() => of(null)), takeUntilDestroyed()).subscribe((year) => this.schoolYear.set(year));
  }

  private rowActions(): DataTableAction[] {
    const items: DataTableAction[] = [];
    if (this.can('serie:modifier')) items.push({ name: 'edit', icon: 'pencil', labelKey: 'c.modifier' });
    if (this.can('serie:supprimer')) {
      const year = this.schoolYear();
      items.push({
        name: 'remove', icon: 'trash', labelKey: 'c.supprimer', danger: true,
        disabled: !!year, reason: year ? this.translate.instant('adm.supprAnneeEnCours', { a: year.libelle }) : undefined,
      });
    }
    return items;
  }

  onAction(event: { name: string; row: DataTableRow }): void {
    const serie = this.series().find((item) => item.id === event.row.id);
    if (!serie) return;
    if (event.name === 'edit') this.openEdit(serie);
    else if (event.name === 'remove') this.askDelete(serie);
  }

  openCreate(): void { this.formError.set(''); this.draft.set({ code: '', libelle: '' }); }

  openEdit(serie: Serie): void {
    this.formError.set('');
    this.draft.set({ id: serie.id, code: String(serie.code), libelle: String(serie.libelle) });
  }

  closeDialog(): void { this.draft.set(null); }

  updateDraft(field: 'code' | 'libelle', value: string): void {
    this.draft.update((draft) => draft ? { ...draft, [field]: value } : draft);
  }

  titleParams(draft: SerieDraft): Record<string, string> {
    return draft.id ? { l: draft.libelle } : { type: this.translate.instant('adm.serie').toLowerCase() };
  }

  save(): void {
    const draft = this.draft();
    if (!draft) return;
    const code = draft.code.trim().toUpperCase();
    const libelle = draft.libelle.trim().toUpperCase();
    if (!code || !libelle) { this.formError.set(this.translate.instant('adm.errChamps')); return; }
    const duplicate = this.series().some((serie) => serie.id !== draft.id && String(serie.code).toLowerCase() === code.toLowerCase());
    if (duplicate) { this.formError.set(this.translate.instant('adm.errCode', { c: code })); return; }
    this.activeRequestId = crypto.randomUUID();
    this.formError.set('');
    this.saving.set(true);
    this.store.dispatch(actions.saveAdministrationEntity({ resource: 'series', id: draft.id, entity: { code, libelle }, requestId: this.activeRequestId }));
  }

  // Toast de succès (ajout / modification) : même message que la maquette « <libellé> · <code> »
  private notifySaved(entity: Record<string, unknown>): void {
    const draft = this.draft();
    if (!draft) return;
    const type = this.translate.instant('adm.serie');
    const title = this.translate.instant(draft.id ? 'adm.structModifie' : 'adm.structAjoute', { type });
    this.toast.success(title, `${String(entity['libelle'] ?? '')} · ${String(entity['code'] ?? '')}`);
  }

  askDelete(serie: Serie): void { this.operationError.set(''); this.deleting.set(serie); }

  confirmDelete(): void {
    const serie = this.deleting();
    if (!serie) return;
    this.deleteRequestId = crypto.randomUUID();
    this.store.dispatch(actions.deleteAdministrationEntity({ resource: 'series', id: serie.id, requestId: this.deleteRequestId }));
  }

  reload(): void {
    this.operationError.set('');
    this.store.dispatch(actions.loadAdministrationResource({ resource: 'series', force: true }));
    this.store.dispatch(actions.loadAdministrationResource({ resource: 'niveaux', force: true }));
  }

  can(permission: string): boolean {
    const user = this.user();
    return !!user && (user.is_super_admin || user.permissions.includes('*') || user.permissions.includes(permission));
  }
}
