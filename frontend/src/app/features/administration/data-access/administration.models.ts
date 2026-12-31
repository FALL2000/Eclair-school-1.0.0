export type AdministrationResource = 'sections' | 'cycles' | 'niveaux' | 'classes' | 'series'
  | 'groupesMatiere' | 'matieres' | 'groupesMatiereEvalue' | 'matieresEvaluees' | 'baremes';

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

export interface Matiere extends AdministrationEntity {
  id: number;
  code: string;
  libelle: string;
}

// Un groupe de matières est chargé avec ses matières (GET /groupe-matiere/all_with_matieres).
export interface GroupeMatiere extends AdministrationEntity {
  id: number;
  libelle: string;
  matieres?: Matiere[];
}

export interface MatiereEvalue extends AdministrationEntity {
  type: string;
  coefficient: number | null;
  id_bareme: number;
}

// Groupe rattaché à un niveau, chargé avec ses matières évaluées
// (GET /groupe-matiere-evalue/all_with_matieres).
export interface GroupeMatiereEvalue extends AdministrationEntity {
  id: number;
  code: string;
  libelle: string;
  id_niveau: number;
  matiere_evalues: MatiereEvalue[];
}

export interface Bareme extends AdministrationEntity {
  valeur_max: number;
}

export interface AdministrationState {
  sections: Section[];
  cycles: Cycle[];
  niveaux: Niveau[];
  classes: Classe[];
  series: Serie[];
  groupesMatiere: GroupeMatiere[];
  matieres: Matiere[];
  groupesMatiereEvalue: GroupeMatiereEvalue[];
  matieresEvaluees: MatiereEvalue[];
  baremes: Bareme[];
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
  baremeId?: number;
  requestId: string;
}

export function parentIdOf(entity: Record<string, unknown>, resource: AdministrationResource): number | null {
  let alternate: string;
  switch (resource) {
    case 'cycles': alternate = 'id_section'; break;
    case 'niveaux': alternate = 'id_cycle'; break;
    case 'classes': alternate = 'id_niveau'; break;
    case 'groupesMatiereEvalue': alternate = 'id_niveau'; break;
    default: return null;
  }
  const value = entity[alternate];
  return typeof value === 'number' ? value : null;
}
