import * as actions from './administration.actions';
import { administrationReducer, initialAdministrationState } from './administration.reducer';

describe('administrationReducer', () => {
  it('keeps a timestamped resource cache and clears its loading state after success', () => {
    const loading = administrationReducer(initialAdministrationState, actions.loadAdministrationResource({ resource: 'sections' }));
    expect(loading.loading.sections).toBe(true);

    const loaded = administrationReducer(loading, actions.loadAdministrationResourceSuccess({
      resource: 'sections', entities: [{ id: 1, code: 'PRI', libelle: 'Primaire' }], loadedAt: 1234,
    }));
    expect(loaded.sections).toEqual([{ id: 1, code: 'PRI', libelle: 'Primaire' }]);
    expect(loaded.loadedAt.sections).toBe(1234);
    expect(loaded.loading.sections).toBe(false);
    expect(loaded.errors.sections).toBeNull();
  });

  it('preserves cached values and stores a load failure for retry', () => {
    const loaded = administrationReducer(initialAdministrationState, actions.loadAdministrationResourceSuccess({
      resource: 'sections', entities: [{ id: 1, code: 'PRI', libelle: 'Primaire' }], loadedAt: 1234,
    }));
    const failed = administrationReducer(loaded, actions.loadAdministrationResourceFailure({ resource: 'sections', error: 'errors.server' }));
    expect(failed.sections).toEqual(loaded.sections);
    expect(failed.loading.sections).toBe(false);
    expect(failed.errors.sections).toBe('errors.server');
  });

  it('upserts a saved entity and removes a deleted entity', () => {
    const saved = administrationReducer(initialAdministrationState, actions.saveAdministrationEntitySuccess({
      resource: 'sections', entity: { id: 1, code: 'PRI', libelle: 'Primaire' }, requestId: 'save-1',
    }));
    const deleted = administrationReducer(saved, actions.deleteAdministrationEntitySuccess({
      resource: 'sections', id: 1, requestId: 'delete-1',
    }));
    expect(saved.sections).toHaveLength(1);
    expect(deleted.sections).toEqual([]);
    expect(deleted.loading.sections).toBe(false);
  });
});