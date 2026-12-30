import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api';
import { AdministrationEntity, AdministrationResource, EntityMutation } from './administration.models';

const RESOURCE_PATH: Record<AdministrationResource, string> = {
  sections: 'section', cycles: 'cycle', niveaux: 'niveau', classes: 'classe', series: 'serie',
  groupesMatiere: 'groupe-matiere', matieres: 'matiere',
};

@Injectable({ providedIn: 'root' })
export class AdministrationApiService {
  private readonly http = inject(HttpClient);

  list(resource: AdministrationResource): Observable<AdministrationEntity[]> {
    // Les groupes de matières sont chargés avec leurs matières pour éviter un second appel.
    const suffix = resource === 'groupesMatiere' ? 'all_with_matieres' : 'all';
    return this.http.get<AdministrationEntity[]>(`${API_BASE_URL}/${RESOURCE_PATH[resource]}/${suffix}`);
  }

  save(mutation: EntityMutation): Observable<AdministrationEntity> {
    const path = RESOURCE_PATH[mutation.resource];
    const url = mutation.id ? `${API_BASE_URL}/${path}/update/${mutation.id}` : `${API_BASE_URL}/${path}/add`;
    let params = new HttpParams();
    if (!mutation.id && mutation.parentId !== undefined) {
      let parentName: string;
      if (mutation.resource === 'cycles') {
        parentName = 'section_id';
      } else if (mutation.resource === 'niveaux') {
        parentName = 'cycle_id';
      } else if (mutation.resource === 'matieres') {
        parentName = 'groupe_matiere_id';
      } else {
        parentName = 'niveau_id';
      }
      params = params.set(parentName, mutation.parentId);
    }
    if (!mutation.id && mutation.resource === 'niveaux' && mutation.serieId !== undefined) {
      params = params.set('serie_id', mutation.serieId);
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