import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TranslateService } from '@ngx-translate/core';

@Injectable({
  providedIn: 'root'
})
export class TranslationService {
  private readonly translate = inject(TranslateService);
  private readonly platformId = inject(PLATFORM_ID);

  constructor() {
    this.translate.addLangs(['fr', 'en']);
    this.translate.setDefaultLang('fr');
    
    if (isPlatformBrowser(this.platformId)) {
      const savedLang = localStorage.getItem('eclair_lang') || 'fr';
      this.use(savedLang);
    } else {
      this.use('fr');
    }
  }

  use(lang: string): void {
    const supportedLanguage = lang === 'en' ? 'en' : 'fr';
    this.translate.use(supportedLanguage);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('eclair_lang', supportedLanguage);
    }
  }

  getCurrentLang(): string {
    return this.translate.currentLang || this.translate.defaultLang;
  }

  instant(key: string, interpolateParams?: object): string {
    return this.translate.instant(key, interpolateParams);
  }
}



