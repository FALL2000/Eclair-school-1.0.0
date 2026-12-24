import { createAction, props } from '@ngrx/store';
import { AdministrationResource, EntityMutation, EntityPayload } from './administration.models';

export const loadAdministrationResource = createAction(
  '[Administration] Load Resource', props<{ resource: AdministrationResource; force?: boolean }>(),
);
export const loadAdministrationResourceSuccess = createAction(
  '[Administration] Load Resource Success', props<{ resource: AdministrationResource; entities: EntityPayload['entity'][]; loadedAt: number }>(),
);
export const loadAdministrationResourceFailure = createAction(
  '[Administration] Load Resource Failure', props<{ resource: AdministrationResource; error: string }>(),
);
export const saveAdministrationEntity = createAction(
  '[Administration] Save Entity', props<EntityMutation>(),
);
export const saveAdministrationEntitySuccess = createAction(
  '[Administration] Save Entity Success', props<{ resource: AdministrationResource; entity: EntityPayload['entity']; requestId: string }>(),
);
export const saveAdministrationEntityFailure = createAction(
  '[Administration] Save Entity Failure', props<{ resource: AdministrationResource; error: string; requestId: string }>(),
);
export const deleteAdministrationEntity = createAction(
  '[Administration] Delete Entity', props<{ resource: AdministrationResource; id: number; requestId: string }>(),
);
export const deleteAdministrationEntitySuccess = createAction(
  '[Administration] Delete Entity Success', props<{ resource: AdministrationResource; id: number; requestId: string }>(),
);
export const deleteAdministrationEntityFailure = createAction(
  '[Administration] Delete Entity Failure', props<{ resource: AdministrationResource; error: string; requestId: string }>(),
);