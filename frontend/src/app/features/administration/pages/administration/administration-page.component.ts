import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Store } from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';
import { selectUser } from '../../../../state/auth/auth.selectors';
import { StructureTabComponent } from '../structure/structure-tab.component';
import { SerieTabComponent } from '../serie/serie-tab.component';
import { MatieresEnsTabComponent } from '../matieres-ens/matieres-ens-tab.component';
import { MatieresTabComponent } from '../matieres/matieres-tab.component';

interface AdministrationTab { id: string; label: string; permissions: string[]; }

const TABS: AdministrationTab[] = [
  { id: 'structure', label: 'adm.tStructure', permissions: ['section:consulter', 'cycle:consulter', 'niveau:consulter', 'classe:consulter'] },
  { id: 'series', label: 'adm.tSeries', permissions: ['serie:consulter'] },
  { id: 'matieresEns', label: 'adm.tMatieresEns', permissions: ['groupe_matiere:consulter', 'matiere:consulter'] },
  { id: 'matieres', label: 'adm.tMatieres', permissions: ['groupe_matiere_evalue:consulter', 'matiere_evalue:consulter'] },
  { id: 'baremes', label: 'adm.tBaremes', permissions: ['bareme:consulter', 'appreciation:consulter'] },
  { id: 'decisions', label: 'adm.tDecisions', permissions: ['discipline_decision:consulter'] },
  { id: 'annees', label: 'adm.tAnnees', permissions: ['annee:consulter', 'trimestre:consulter'] },
  { id: 'configuration', label: 'adm.tConfiguration', permissions: ['configuration:consulter'] },
];

@Component({
  selector: 'app-administration-page',
  standalone: true,
  imports: [RouterLink, TranslateModule, StructureTabComponent, SerieTabComponent, MatieresEnsTabComponent, MatieresTabComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './administration-page.component.html',
  styles: [`
    .placeholder{padding:26px;border:1px solid var(--border);border-radius:var(--radius-lg);background:var(--surface)}
    .placeholder h2{margin:0 0 8px;font-size:17px}
    .placeholder p{color:var(--text-muted)}
  `],
})
export class AdministrationPageComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly user = this.store.selectSignal(selectUser);
  private readonly routeTab = signal(this.route.snapshot.firstChild?.paramMap.get('tab') ?? 'structure');
  readonly tabs = computed(() => {
    const user = this.user();
    if (!user) return [];
    return TABS.filter((tab) => user.is_super_admin || user.permissions.includes('*') || tab.permissions.some((permission) => user.permissions.includes(permission)));
  });
  readonly activeTab = computed(() => this.tabs().some((tab) => tab.id === this.routeTab()) ? this.routeTab() : (this.tabs()[0]?.id ?? ''));
  readonly activeLabel = computed(() => this.tabs().find((tab) => tab.id === this.activeTab())?.label ?? 'adm.titre');

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const tab = this.router.url.split('/').filter(Boolean)[1] ?? 'structure';
      this.routeTab.set(tab);
      this.navigateToVisibleTab(tab);
    });
  }

  ngOnInit(): void {
    if (!this.route.snapshot.firstChild?.paramMap.get('tab')) this.navigateToVisibleTab('');
  }

  private navigateToVisibleTab(tab: string): void {
    const visibleTabs = this.tabs();
    if (visibleTabs.length && !visibleTabs.some((item) => item.id === tab)) {
      void this.router.navigate(['/administration', visibleTabs[0].id], { replaceUrl: true });
    }
  }
}