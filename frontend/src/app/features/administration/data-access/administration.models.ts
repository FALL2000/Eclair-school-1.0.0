export type AdministrationResource = 'sections' | 'cycles' | 'niveaux' | 'classes' | 'series';

export interface AdministrationEntity extends Record<string, unknown> {
  id: number;
  code: string;
  libelle: string;
}

export type Section = AdministrationEntity;
export type Cycle = AdministrationEntity & { id_section: number };
export interface Niveau extends AdministrationEntity {
  id_cycle: number;
  montant_inscription: number;
  id_serie: number | null;
}
export type Classe = AdministrationEntity & { id_niveau: number };
export type Serie = AdministrationEntity;

export interface AdministrationState {
  sections: Section[];
  cycles: Cycle[];
  niveaux: Niveau[];
  classes: Classe[];
  series: Serie[];
  loadedAt: Partial<Record<AdministrationResource, number>>;
  loading: Partial<Record<AdministrationResource, boolean>>;
  errors: Partial<Record<AdministrationResource, string | null>>;
}

export interface EntityPayload {
  resource: AdministrationResource;
  entity: Partial<AdministrationEntity> & Record<string, unknown>;
  parentId?: number;
}

export interface EntityMutation {
  resource: AdministrationResource;
  id?: number;
  entity?: Partial<AdministrationEntity> & Record<string, unknown>;
  parentId?: number;
  serieId?: number;
  requestId: string;
}

export function parentIdOf(entity: Record<string, unknown>, resource: AdministrationResource): number | null {
  let alternate: string;
  switch (resource) {
    case 'cycles': alternate = 'id_section'; break;
    case 'niveaux': alternate = 'id_cycle'; break;
    case 'classes': alternate = 'id_niveau'; break;
    default: return null;
  }
  const value = entity[alternate];
  return typeof value === 'number' ? value : null;
}