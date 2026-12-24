import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Store } from '@ngrx/store';
import { TranslateModule } from '@ngx-translate/core';
import { selectUser } from '../../../../state/auth/auth.selectors';
import { StructureTabComponent } from '../structure/structure-tab.component';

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
  imports: [RouterLink, TranslateModule, StructureTabComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './administration-page.component.html',
  styles: [`
    .administration-page{max-width:1440px;margin:0 auto}.page-heading{margin:0 0 18px}.page-heading h1{margin:0;font-size:24px}.page-heading p{margin:5px 0 0;color:#64748b}.tabs{display:flex;gap:4px;overflow-x:auto;margin:0 0 18px;padding:4px;border-bottom:1px solid #e2e8f0;scrollbar-width:thin}.tab{flex:none;padding:10px 12px;border-bottom:2px solid transparent;color:#475569;text-decoration:none;white-space:nowrap}.tab:hover{background:#f1f5f9}.tab.active{border-color:#2563eb;color:#1d4ed8;font-weight:650}.placeholder{padding:26px;border:1px solid #e2e8f0;border-radius:10px;background:#fff}.placeholder h2{margin:0 0 8px;font-size:18px}.placeholder p,.page-heading p{color:#64748b}:host-context([data-theme='dark']) .tabs{border-color:#334155}:host-context([data-theme='dark']) .tab{color:#cbd5e1}:host-context([data-theme='dark']) .tab.active{color:#93c5fd}:host-context([data-theme='dark']) .placeholder{border-color:#334155;background:#111c2f}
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