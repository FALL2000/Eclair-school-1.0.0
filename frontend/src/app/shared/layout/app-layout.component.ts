import { AsyncPipe, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, ElementRef, HostListener, inject, PLATFORM_ID, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Store } from '@ngrx/store';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { catchError, filter, map, merge, of, shareReplay } from 'rxjs';

import { TranslationService } from '../../core/services/translation';
import { AuthService } from '../../core/services/auth.service';
import { logout } from '../../state/auth/auth.actions';
import { selectUser } from '../../state/auth/auth.selectors';
import { SchoolIdentity } from '../ui/school-identity/school-identity';
import { NAVIGATION_GROUPS, NAVIGATION_ITEMS } from './navigation.config';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [AsyncPipe, RouterLink, RouterLinkActive, RouterOutlet, TranslateModule, SchoolIdentity],
  templateUrl: './app-layout.component.html',
  styleUrl: './app-layout.component.scss',
})
export class AppLayoutComponent {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly translation = inject(TranslationService);
  private readonly authService = inject(AuthService);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  readonly user$ = this.store.select(selectUser);
  readonly groups = NAVIGATION_GROUPS;
  readonly isDark = signal(false);
  readonly language$ = this.translate.onLangChange.pipe(map((event) => event.lang));
  readonly currentLabel$ = merge(
    of(null),
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
  ).pipe(
    map(() => this.router.url.split('?')[0].split('/').find(Boolean) ?? 'dashboard'),
    map((path) => NAVIGATION_ITEMS.find((item) => item.path === path)?.label ?? 'nav.navigation'),
  );

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const dark = this.document.defaultView?.localStorage.getItem('eclair_theme') === 'dark';
      this.isDark.set(dark);
      this.document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
    }
  }
  readonly sidebarOpen = signal(false);
  readonly sidebarCollapsed = signal(false);
  readonly userMenuOpen = signal(false);
  readonly schoolYear$ = this.authService.schoolYear().pipe(
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  userDisplayName(user: { username: string; prenom?: string | null; nom?: string | null }): string {
    const fullName = [user.prenom, user.nom].filter((part) => part?.trim()).join(' ');
    return fullName || user.username;
  }

  userInitials(user: { username: string; prenom?: string | null; nom?: string | null }): string {
    const firstName = user.prenom?.trim();
    const lastName = user.nom?.trim();
    if (firstName && lastName) return `${firstName[0]}${lastName[0]}`.toUpperCase();
    if (firstName || lastName) return (firstName || lastName || '')[0].toUpperCase();
    return user.username.slice(0, 1).toUpperCase();
  }

  hasPermission(permissions: string[], required?: string, isSuperAdmin = false): boolean {
    if (!required) return true;
    return isSuperAdmin || permissions.includes('*') ||
      required.split('|').some((permission) => permissions.includes(permission));
  }

  visibleItems<T extends { permission?: string }>(
    items: T[],
    permissions: string[],
    isSuperAdmin = false,
  ): T[] {
    return items.filter((item) => this.hasPermission(permissions, item.permission, isSuperAdmin));
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  collapseSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  closeMenusOnEscape(): void {
    this.closeUserMenu();
    this.closeSidebar();
  }

  @HostListener('document:click', ['$event'])
  closeUserMenuOnOutsideClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target)) {
      this.closeUserMenu();
    }
  }

  setLanguage(language: 'fr' | 'en'): void {
    this.translation.use(language);
  }

  toggleTheme(): void {
    const dark = !this.isDark();
    this.isDark.set(dark);
    this.document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
    if (isPlatformBrowser(this.platformId)) {
      this.document.defaultView?.localStorage.setItem('eclair_theme', dark ? 'dark' : 'light');
    }
  }

  signOut(): void {
    this.closeUserMenu();
    this.store.dispatch(logout());
  }
}