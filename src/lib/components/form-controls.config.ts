import {EnvironmentProviders, InjectionToken, makeEnvironmentProviders} from '@angular/core';

/**
 * URL base usada pelo `select-box` quando o `endpoint` informado é relativo
 * (ex.: `endpoint="/cidades"` vira `${apiBase}/cidades`). URLs absolutas são usadas como estão.
 */
export const FORM_CONTROLS_API_BASE = new InjectionToken<string>('FORM_CONTROLS_API_BASE', {
  providedIn: 'root',
  factory: () => '',
});

export interface FormControlsDefaults {
  /** `true` = campo válido não fica verde. Pode ser trocado em cada campo com `no-valid-border`. */
  noValidBorder: boolean;
  /** Campo inválido fica vermelho. Pode ser trocado em cada campo com `show-error-icon`. */
  showErrorIcon: boolean;
}

/** Padrões dos componentes; cada campo pode sobrescrever pelo atributo correspondente. */
export const FORM_CONTROLS_DEFAULTS = new InjectionToken<FormControlsDefaults>('FORM_CONTROLS_DEFAULTS', {
  providedIn: 'root',
  factory: () => ({noValidBorder: false, showErrorIcon: true}),
});

export interface FormControlsConfig extends Partial<FormControlsDefaults> {
  apiBase?: string;
}

/**
 * Opcional. Define a URL base dos endpoints relativos do select-box e os padrões dos campos.
 *
 * @example provideFormControls({ apiBase: environment.apiBase, noValidBorder: true })
 */
export function provideFormControls(config: FormControlsConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    {provide: FORM_CONTROLS_API_BASE, useValue: config.apiBase ?? ''},
    {
      provide: FORM_CONTROLS_DEFAULTS,
      useValue: {
        noValidBorder: config.noValidBorder ?? false,
        showErrorIcon: config.showErrorIcon ?? true,
      } satisfies FormControlsDefaults,
    },
  ]);
}

/**
 * Resolve se o campo válido fica verde: `no-valid-border` no campo > `show-success-icon`
 * no campo (nome antigo) > padrão do projeto.
 */
export function resolveShowValidBorder(
  noValidBorder: boolean | undefined,
  showSuccessIcon: boolean | undefined,
  defaults: FormControlsDefaults,
): boolean {
  if (noValidBorder !== undefined) return !noValidBorder;
  if (showSuccessIcon !== undefined) return showSuccessIcon;
  return !defaults.noValidBorder;
}
