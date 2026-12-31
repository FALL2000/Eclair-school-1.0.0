import { AfterViewInit, Directive, ElementRef, OnDestroy, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

// Colonnes qui servent de titre de carte sur petit écran (comme la maquette).
const TITRE_KEYS = ['c.eleve', 'ens.enseignant', 'usr.utilisateur', 'c.matiere', 'c.evaluation', 'usr.module'];

// Rend les tableaux `.dt` en cartes sur petit écran (CSS `@media (max-width: 640px)`).
// Chaque cellule reçoit le libellé de sa colonne (`data-label`) ; la colonne « titre »
// passe en tête de carte, la colonne « # » est masquée et les boutons vont en pied de carte.
@Directive({ selector: 'table.dt[appTableCards]', standalone: true })
export class TableCardsDirective implements AfterViewInit, OnDestroy {
  private readonly element: ElementRef<HTMLTableElement> = inject(ElementRef);
  private readonly translate = inject(TranslateService);
  private observer?: MutationObserver;

  ngAfterViewInit(): void {
    // Les lignes et les traductions évoluent sans recréer le <table> : on réapplique à chaque changement.
    this.observer = new MutationObserver(() => this.apply());
    this.apply();
  }

  ngOnDestroy(): void { this.observer?.disconnect(); }

  private apply(): void {
    // On suspend l'observation pendant la mise à jour pour ne pas réagir à nos propres attributs/classes.
    this.observer?.disconnect();
    const table: HTMLTableElement = this.element.nativeElement;
    const headers = Array.from(table.querySelectorAll<HTMLTableCellElement>('thead tr:last-child th'))
      .map((th) => (th.textContent ?? '').replace(/\s+/g, ' ').trim());
    const titres = TITRE_KEYS.map((key) => this.translate.instant(key));
    const titleIndex = this.titleIndex(headers, titres);
    table.classList.add('dt-cartes');
    for (const row of table.querySelectorAll<HTMLTableRowElement>('tbody tr')) this.applyRow(row, headers, titleIndex);
    this.observer?.observe(table, { childList: true, subtree: true, characterData: true });
  }

  private titleIndex(headers: string[], titres: string[]): number {
    const found = headers.findIndex((header) => titres.includes(header));
    return found >= 0 ? found : Math.max(0, headers.findIndex((header) => header && header !== '#' && header !== 'N°'));
  }

  private applyRow(row: HTMLTableRowElement, headers: string[], titleIndex: number): void {
    const cells = Array.from(row.children) as HTMLTableCellElement[];
    if (cells.length === 1 && cells[0].colSpan > 1) { row.classList.add('ligne-pleine'); return; }
    let col = 0;
    for (const cell of cells) {
      const header = headers[col];
      cell.classList.remove('cell-titre', 'cell-index', 'cell-actions', 'cell-vide');
      delete cell.dataset['label'];
      // Une cellule sans contenu (ex. colonne « Barème » d'une ligne de groupe) ne doit pas
      // produire une ligne vide étiquetée sur la carte.
      if (!cell.textContent?.trim() && !cell.querySelector('button, input, select, a, i, .tag')) {
        cell.classList.add('cell-vide');
        col += cell.colSpan || 1;
        continue;
      }
      if (header) cell.dataset['label'] = header;
      if (col === titleIndex) cell.classList.add('cell-titre');
      else if (header === '#' || header === 'N°') cell.classList.add('cell-index');
      else if (headers.length && !header) cell.classList.add('cell-actions');
      col += cell.colSpan || 1;
    }
  }
}
