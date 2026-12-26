import { ApplicationConfig, provideBrowserGlobalErrorListeners, importProvidersFrom, provideAppInitializer, inject, PLATFORM_ID, DOCUMENT } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideEffects } from '@ngrx/effects';
import { provideStore, Store } from '@ngrx/store';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeng/themes/aura';
import { definePreset } from '@primeng/themes';
import { TranslateModule, TranslateLoader, TranslateService, TranslateParser, TranslateDefaultParser } from '@ngx-translate/core';
import { firstValueFrom, from, Observable } from 'rxjs';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { serverErrorInterceptor } from './core/interceptors/server-error.interceptor';
import { AuthEffects } from './state/auth/auth.effects';
import { authReducer } from './state/auth/auth.reducer';
import { AuthService } from './core/services/auth.service';
import { authSessionRestored } from './state/auth/auth.actions';
import { administrationReducer } from './features/administration/data-access/administration.reducer';
import { AdministrationEffects } from './features/administration/data-access/administration.effects';

class LocalTranslateLoader implements TranslateLoader {
  getTranslation(language: string): Observable<Record<string, string>> {
    return from(
      language === 'en'
        ? import('../assets/i18n/en.json').then((translations) => translations.default)
        : import('../assets/i18n/fr.json').then((translations) => translations.default),
    );
  }
}

const EclairBluePreset = definePreset(Aura, {
  semantic: {
    colorScheme: {
      light: {
        primary: {
          color: '{blue.600}',
          inverseColor: '#ffffff',
          hoverColor: '{blue.700}',
          activeColor: '{blue.800}',
        },
      },
      dark: {
        primary: {
          color: '{blue.400}',
          inverseColor: '{blue.950}',
          hoverColor: '{blue.300}',
          activeColor: '{blue.200}',
        },
      },
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideAppInitializer(() => {
      const translate = inject(TranslateService);
      const platformId = inject(PLATFORM_ID);
      const document = inject(DOCUMENT);
      const savedLanguage = isPlatformBrowser(platformId)
        ? document.defaultView?.localStorage.getItem('eclair_lang')
        : null;
      return firstValueFrom(translate.use(savedLanguage === 'en' ? 'en' : 'fr'));
    }),
    provideAppInitializer(async () => {
      const platformId = inject(PLATFORM_ID);
      if (!isPlatformBrowser(platformId)) return;

      const authService = inject(AuthService);
      const store = inject(Store);
      try {
        const tokenResponse = await firstValueFrom(authService.refresh());
        if (!tokenResponse.access_token) return;
        const user = await firstValueFrom(authService.me(tokenResponse.access_token));
        store.dispatch(authSessionRestored({ accessToken: tokenResponse.access_token, user }));
      } catch {
        // Pas de cookie valide : on laisse les routes protégées rediriger vers /login.
      }
    }),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideClientHydration(withEventReplay()),
    provideHttpClient(withFetch(), withInterceptors([serverErrorInterceptor, authInterceptor])),
    provideStore({ auth: authReducer, administration: administrationReducer }),
    provideEffects(AuthEffects, AdministrationEffects),
    importProvidersFrom(TranslateModule.forRoot({
        defaultLanguage: 'fr',
        loader: {
          provide: TranslateLoader,
          useClass: LocalTranslateLoader,
        },
        // Les traductions utilisent la syntaxe « {param} » (comme la maquette), alors que
        // ngx-translate interpole par défaut avec « {{ param }} » : on aligne le parseur.
        parser: {
          provide: TranslateParser,
          useFactory: () => {
            const parser = new TranslateDefaultParser();
            parser.templateMatcher = /\{\s?([^{}\s]*)\s?\}/g;
            return parser;
          },
        },
      })),
    providePrimeNG({
      theme: {
        preset: EclairBluePreset,
        options: {
          darkModeSelector: '[data-theme="dark"]',
          cssLayer: false,
        },
      }
    })
  ]
};






