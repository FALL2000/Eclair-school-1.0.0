export interface NavigationItem {
  path: string;
  label: string;
  icon: string;
  permission?: string;
}

export interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

export const NAVIGATION_GROUPS: NavigationGroup[] = [
  { label: 'nav.g.general', items: [{ path: 'dashboard', label: 'nav.dashboard', icon: 'pi-home' }] },
  {
    label: 'nav.g.eleves',
    items: [
      { path: 'eleves', label: 'nav.eleves', icon: 'pi-users', permission: 'eleve:consulter' },
      { path: 'inscription', label: 'nav.inscription', icon: 'pi-user-plus', permission: 'eleve:inscrire' },
    ],
  },
  {
    label: 'nav.g.enseignement',
    items: [
      { path: 'enseignants', label: 'nav.enseignants', icon: 'pi-id-card', permission: 'enseignant:consulter' },
      { path: 'emploi-du-temps', label: 'nav.edt', icon: 'pi-calendar', permission: 'cours:consulter' },
      {
        path: 'presences', label: 'nav.presences', icon: 'pi-check-square',
        permission: 'presence_eleve:consulter|presence_enseignant:consulter',
      },
      { path: 'salaires', label: 'nav.salaires', icon: 'pi-money-bill', permission: 'salaire:consulter' },
    ],
  },
  {
    label: 'nav.g.evaluations',
    items: [
      { path: 'evaluations', label: 'nav.evaluations', icon: 'pi-list', permission: 'evaluation:consulter' },
      { path: 'notes', label: 'nav.notes', icon: 'pi-pencil', permission: 'notation:consulter' },
      { path: 'discipline', label: 'nav.discipline', icon: 'pi-exclamation-triangle', permission: 'discipline_eleve:consulter' },
      { path: 'bulletins', label: 'nav.bulletins', icon: 'pi-file', permission: 'bulletin:generer' },
    ],
  },
  {
    label: 'nav.g.scolarite',
    items: [{ path: 'scolarite', label: 'nav.scolarite', icon: 'pi-wallet', permission: 'reglement:consulter' }],
  },
  {
    label: 'nav.g.administration',
    items: [
      { path: 'administration', label: 'nav.parametrage', icon: 'pi-cog', permission: 'section:consulter|cycle:consulter|niveau:consulter|classe:consulter|serie:consulter|groupe_matiere:consulter|matiere:consulter|groupe_matiere_evalue:consulter|matiere_evalue:consulter|bareme:consulter|appreciation:consulter|discipline_decision:consulter|annee:consulter|trimestre:consulter|configuration:consulter' },
      { path: 'utilisateurs', label: 'nav.utilisateurs', icon: 'pi-shield', permission: 'utilisateur:consulter' },
    ],
  },
];

export const NAVIGATION_ITEMS = NAVIGATION_GROUPS.flatMap((group) => group.items);