import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

import { TranslationService } from './translation';

describe('TranslationService', () => {
  let service: TranslationService;

  beforeEach(() => {
    const translateService = {
      addLangs: vi.fn(),
      setDefaultLang: vi.fn(),
      use: vi.fn(),
      currentLang: 'fr',
      defaultLang: 'fr',
      instant: vi.fn((key: string) => key),
    };

    TestBed.configureTestingModule({
      providers: [
        TranslationService,
        { provide: TranslateService, useValue: translateService },
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });
    service = TestBed.inject(TranslationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should expose the current language', () => {
    expect(service.getCurrentLang()).toBe('fr');
  });
});
