import {Component, inject} from '@angular/core';
import {Theme, ThemeService} from '@nifty/shared-core/services/theme.service';

@Component({
  selector: 'alg-theme-switcher',
  imports: [],
  template: `
    <div class="form-check form-check-alt form-switch mx-md-2">
      <input class="form-check-input mode-switcher"
             type="checkbox"
             role="switch"
             [checked]="isDarkTheme"
             (change)="toggleTheme($event)">
      <label class="form-check-label ps-1 fw-bold d-none d-md-flex align-items-center" for="headerThemeToggler">
        <i class="mode-switcher-icon icon-light psi-sun fs-5" [class.d-none]="isDarkTheme"></i>
        <i class="mode-switcher-icon icon-dark psi-half-moon" [class.d-none]="!isDarkTheme"></i>
      </label>
    </div>
  `
})
export class ThemeSwitcherComponent {

  isDarkTheme = false;
  themeService = inject(ThemeService);

  constructor() {
    this.themeService.currentTheme$.subscribe(theme => {
      this.isDarkTheme = theme === 'dark';
    });
  }

  toggleTheme(event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    this.themeService.setColorMode(isChecked ? Theme.dark : Theme.light);
  }

}
