import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, exhaustMap, groupBy, map, mergeMap, of, switchMap, take } from 'rxjs';
import { administrationErrorMessage } from '../../../core/services/administration-error';
import * as actions from './administration.actions';
import { AdministrationApiService } from './administration-api.service';
import { AdministrationResource } from './administration.models';
import { selectAdministrationState } from './administration.selectors';

const STALE_TIME = 60_000;
const RELATED_RESOURCES: Record<AdministrationResource, AdministrationResource[]> = {
  sections: ['sections', 'cycles', 'niveaux', 'classes'],
  cycles: ['cycles', 'niveaux', 'classes'],
  niveaux: ['niveaux', 'classes'],
  classes: ['classes'],
  series: ['series'],
  // Le groupe embarque ses matières : recharger le groupe suffit à rafraîchir les deux.
  groupesMatiere: ['groupesMatiere'],
  matieres: ['groupesMatiere'],
  groupesMatiereEvalue: ['groupesMatiereEvalue'],
  matieresEvaluees: ['groupesMatiereEvalue'],
  baremes: ['baremes', 'groupesMatiereEvalue'],
};

@Injectable()
export class AdministrationEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly api = inject(AdministrationApiService);

  readonly loadResource$ = createEffect(() => this.actions$.pipe(ofType(actions.loadAdministrationResource), groupBy(({ resource }) => resource), mergeMap((resourceActions$) => resourceActions$.pipe(exhaustMap((action) => this.loadResource(action))))));

  readonly saveEntity$ = createEffect(() => this.actions$.pipe(ofType(actions.saveAdministrationEntity), exhaustMap((mutation) => this.saveEntity(mutation))));

  readonly deleteEntity$ = createEffect(() => this.actions$.pipe(ofType(actions.deleteAdministrationEntity), exhaustMap((mutation) => this.deleteEntity(mutation))));

  private loadResource(action: ReturnType<typeof actions.loadAdministrationResource>) {
    return this.store.select(selectAdministrationState).pipe(
      take(1),
      switchMap((state) => {
        const loadedAt = state.loadedAt[action.resource] ?? 0;
        if (action.force !== true && loadedAt > 0 && Date.now() - loadedAt <= STALE_TIME) {
          return of(actions.loadAdministrationResourceSuccess({ resource: action.resource, entities: state[action.resource], loadedAt }));
        }
        return this.api.list(action.resource).pipe(
          map((entities) => actions.loadAdministrationResourceSuccess({ resource: action.resource, entities, loadedAt: Date.now() })),
          catchError((error: unknown) => of(actions.loadAdministrationResourceFailure({ resource: action.resource, error: administrationErrorMessage(error) }))),
        );
      }),
    );
  }

  private saveEntity(mutation: ReturnType<typeof actions.saveAdministrationEntity>) {
    return this.api.save(mutation).pipe(
      switchMap((entity) => [
        actions.saveAdministrationEntitySuccess({ resource: mutation.resource, entity, requestId: mutation.requestId }),
        ...RELATED_RESOURCES[mutation.resource].map((resource) => actions.loadAdministrationResource({ resource, force: true })),
      ]),
      catchError((error: unknown) => of(actions.saveAdministrationEntityFailure({ resource: mutation.resource, error: administrationErrorMessage(error), requestId: mutation.requestId }))),
    );
  }

  private deleteEntity(mutation: ReturnType<typeof actions.deleteAdministrationEntity>) {
    return this.api.delete(mutation.resource, mutation.id).pipe(
      switchMap(() => [
        actions.deleteAdministrationEntitySuccess({ resource: mutation.resource, id: mutation.id, requestId: mutation.requestId }),
        ...RELATED_RESOURCES[mutation.resource].map((resource) => actions.loadAdministrationResource({ resource, force: true })),
      ]),
      catchError((error: unknown) => of(actions.deleteAdministrationEntityFailure({ resource: mutation.resource, error: administrationErrorMessage(error), requestId: mutation.requestId }))),
    );
  }
}