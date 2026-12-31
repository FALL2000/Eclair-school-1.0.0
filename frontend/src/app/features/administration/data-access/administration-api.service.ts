import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api';
import { AdministrationEntity, AdministrationResource, EntityMutation } from './administration.models';

const RESOURCE_PATH: Record<AdministrationResource, string> = {
  sections: 'section', cycles: 'cycle', niveaux: 'niveau', classes: 'classe', series: 'serie',
  groupesMatiere: 'groupe-matiere', matieres: 'matiere',
  groupesMatiereEvalue: 'groupe-matiere-evalue', matieresEvaluees: 'matiere-evalue', baremes: 'bareme',
};

const PARENT_QUERY: Partial<Record<AdministrationResource, string>> = {
  cycles: 'section_id',
  niveaux: 'cycle_id',
  classes: 'niveau_id',
  matieres: 'groupe_matiere_id',
  groupesMatiereEvalue: 'niveau_id',
  matieresEvaluees: 'groupe_matiere_evalue_id',
};

@Injectable({ providedIn: 'root' })
export class AdministrationApiService {
  private readonly http = inject(HttpClient);

  list(resource: AdministrationResource): Observable<AdministrationEntity[]> {
    // Les groupes (enseignées / évaluées) sont chargés avec leurs matières pour éviter un second appel.
    const suffix = resource === 'groupesMatiere' || resource === 'groupesMatiereEvalue' ? 'all_with_matieres' : 'all';
    return this.http.get<AdministrationEntity[]>(`${API_BASE_URL}/${RESOURCE_PATH[resource]}/${suffix}`);
  }

  save(mutation: EntityMutation): Observable<AdministrationEntity> {
    const path = RESOURCE_PATH[mutation.resource];
    const url = mutation.id ? `${API_BASE_URL}/${path}/update/${mutation.id}` : `${API_BASE_URL}/${path}/add`;
    let params = new HttpParams();
    const parentParam = PARENT_QUERY[mutation.resource];
    if (!mutation.id && mutation.parentId !== undefined && parentParam) {
      params = params.set(parentParam, mutation.parentId);
    }
    if (!mutation.id && mutation.resource === 'niveaux' && mutation.serieId !== undefined) {
      params = params.set('serie_id', mutation.serieId);
    }
    if (!mutation.id && mutation.resource === 'matieresEvaluees' && mutation.baremeId !== undefined) {
      params = params.set('bareme_id', mutation.baremeId);
    }
    return this.http.request<AdministrationEntity>(mutation.id ? 'PATCH' : 'POST', url, {
      body: mutation.entity,
      params,
    });
  }

  delete(resource: AdministrationResource, id: number): Observable<unknown> {
    return this.http.delete(`${API_BASE_URL}/${RESOURCE_PATH[resource]}/delete/${id}`);
  }
}