import { createReducer, on } from '@ngrx/store';
import * as actions from './administration.actions';
import { AdministrationResource, AdministrationState } from './administration.models';

export const initialAdministrationState: AdministrationState = {
  sections: [], cycles: [], niveaux: [], classes: [], series: [], groupesMatiere: [], matieres: [],
  groupesMatiereEvalue: [], matieresEvaluees: [], baremes: [], loadedAt: {}, loading: {}, errors: {},
};

function withEntities(state: AdministrationState, resource: AdministrationResource, entities: AdministrationState[AdministrationResource]): AdministrationState {
  return { ...state, [resource]: entities };
}

export const administrationReducer = createReducer(
  initialAdministrationState,
  on(actions.loadAdministrationResource, (state, { resource }) => ({
    ...state, loading: { ...state.loading, [resource]: true }, errors: { ...state.errors, [resource]: null },
  })),
  on(actions.loadAdministrationResourceSuccess, (state, { resource, entities, loadedAt }) => ({
    ...withEntities(state, resource, entities as AdministrationState[AdministrationResource]),
    loadedAt: { ...state.loadedAt, [resource]: loadedAt },
    loading: { ...state.loading, [resource]: false }, errors: { ...state.errors, [resource]: null },
  })),
  on(actions.loadAdministrationResourceFailure, (state, { resource, error }) => ({
    ...state, loading: { ...state.loading, [resource]: false }, errors: { ...state.errors, [resource]: error },
  })),
  on(actions.saveAdministrationEntitySuccess, (state, { resource, entity }) => {
    const current = state[resource];
    const index = current.findIndex((item) => item.id === entity.id);
    const updated = index < 0 ? [...current, entity] : current.map((item, itemIndex) => itemIndex === index ? entity : item);
    return { ...withEntities(state, resource, updated as AdministrationState[AdministrationResource]), loadedAt: { ...state.loadedAt, [resource]: Date.now() }, loading: { ...state.loading, [resource]: false }, errors: { ...state.errors, [resource]: null } };
  }),
  on(actions.deleteAdministrationEntitySuccess, (state, { resource, id }) => ({
    ...withEntities(state, resource, (state[resource] as { id: number }[]).filter((entity) => entity.id !== id) as AdministrationState[AdministrationResource]),
    loadedAt: { ...state.loadedAt, [resource]: Date.now() }, loading: { ...state.loading, [resource]: false }, errors: { ...state.errors, [resource]: null },
  })),
  on(actions.saveAdministrationEntityFailure, (state, { resource, error }) => ({ ...state, loading: { ...state.loading, [resource]: false }, errors: { ...state.errors, [resource]: error } })),
  on(actions.deleteAdministrationEntityFailure, (state, { resource, error }) => ({ ...state, loading: { ...state.loading, [resource]: false }, errors: { ...state.errors, [resource]: error } })),
);