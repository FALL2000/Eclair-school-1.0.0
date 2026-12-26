import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AdministrationResource, AdministrationState } from './administration.models';

export const selectAdministrationState = createFeatureSelector<AdministrationState>('administration');
export const selectAdministrationResource = (resource: AdministrationResource) => createSelector(
  selectAdministrationState,
  (state) => ({ entities: state[resource], loading: state.loading[resource] ?? false, error: state.errors[resource] ?? null, loadedAt: state.loadedAt[resource] ?? 0 }),
);
export const selectStructure = createSelector(selectAdministrationState, (state) => ({
  sections: state.sections, cycles: state.cycles, niveaux: state.niveaux, classes: state.classes, series: state.series,
  loading: ['sections', 'cycles', 'niveaux', 'classes', 'series'].some((resource) => state.loading[resource as AdministrationResource]),
  errors: ['sections', 'cycles', 'niveaux', 'classes'].flatMap((resource) => {
    const error = state.errors[resource as AdministrationResource];
    return error ? [error] : [];
  }),
}));