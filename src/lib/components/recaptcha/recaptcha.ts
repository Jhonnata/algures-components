import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '@env/environment';

declare global {
  interface Window {
    readonly grecaptcha: any;
    onRecaptchaLoad: () => void;
    onRecaptchaV3Load: () => void;
  }
}

let recaptchaV3ScriptPromise: Promise<void> | null = null;
let recaptchaV3Loaded = false;

/**
 * Componente de reCAPTCHA com suporte a v2 (checkbox) e v3 (invisible).
 *
 * ## v2 (padrão)
 * Renderiza o widget visível na tela. Emite o token via `(resolved)`.
 *
 * ## v3
 * Não renderiza nenhum widget visível. O token é obtido silenciosamente.
 * - O badge do Google fica oculto por padrão (legalmente permitido com divulgação adequada).
 * - Chame `execute(action?)` para obter um token programmaticamente, ou
 *   use o `Input` `(resolved)` que é emitido automaticamente ao carregar.
 *
 * @example v3
 * ```html
 * <alg-recaptcha version="v3" action="submit" (resolved)="onToken($event)"></alg-recaptcha>
 * ```
 */
@Component({
  selector: 'alg-recaptcha',
  standalone: true,
  imports: [],
  templateUrl: './recaptcha.html',
  styleUrl: './recaptcha.css',
})
export class Recaptcha implements OnInit, OnDestroy {
  /** Versão do reCAPTCHA: 'v2' (checkbox visível) ou 'v3' (invisível). */
  @Input() version: 'v2' | 'v3' = 'v2';

  /** Ação para o reCAPTCHA v3 (usada para análise de risco no console do Google). */
  @Input() action = 'submit';

  /** Emite o token gerado pelo reCAPTCHA. */
  @Output() resolved = new EventEmitter<string>();

  /** Emite em caso de erro (apenas v2). */
  @Output() error = new EventEmitter<void>();

  private readonly platformId = inject(PLATFORM_ID);
  private widgetId: number | null = null;
  private v3Ready = false;

  readonly siteKey = `${environment.recaptchaSiteKey}`;

  // ─── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    if (this.version === 'v3') {
      this.loadV3Script();
    } else {
      this.loadV2Script();
    }
  }

  ngOnDestroy(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    if (this.version === 'v2' && this.widgetId !== null) {
      try {
        window.grecaptcha?.reset(this.widgetId);
      } catch (e) {
        console.error('[reCAPTCHA] Erro ao resetar widget v2:', e);
      }
    }
  }

  // ─── API pública ───────────────────────────────────────────────────────────

  /**
   * (v3) Executa o reCAPTCHA e resolve com o token.
   * Retorna uma Promise para que possa ser usada em fluxos async/await.
   */
  execute(action?: string): Promise<string> {
    const act = action ?? this.action;

    if (this.version !== 'v3') {
      console.warn('[reCAPTCHA] execute() só está disponível na versão v3.');
      return Promise.resolve('');
    }

    return new Promise<string>((resolve, reject) => {
      const run = () => {
        window.grecaptcha.ready(() => {
          window.grecaptcha
            .execute(this.siteKey, { action: act })
            .then((token: string) => {
              this.resolved.emit(token);
              resolve(token);
            })
            .catch((err: any) => {
              console.error('[reCAPTCHA v3] Erro ao executar:', err);
              this.error.emit();
              reject(err);
            });
        });
      };

      this.ensureV3Ready()
        .then(run)
        .catch((err) => {
          console.error('[reCAPTCHA v3] Erro ao carregar script:', err);
          this.error.emit();
          reject(err);
        });
    });
  }

  /** (v2) Reseta o widget. */
  reset(): void {
    if (this.version === 'v2' && this.widgetId !== null && window.grecaptcha) {
      window.grecaptcha.reset(this.widgetId);
    }
  }

  /** (v2) Retorna o token atual sem emitir evento. */
  getResponse(): string | null {
    if (this.version === 'v2' && this.widgetId !== null && window.grecaptcha) {
      return window.grecaptcha.getResponse(this.widgetId);
    }
    return null;
  }

  // ─── Privado ───────────────────────────────────────────────────────────────

  private loadV2Script(): void {
    if (window.grecaptcha) {
      this.renderV2();
      return;
    }

    window.onRecaptchaLoad = () => this.renderV2();

    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?onload=onRecaptchaLoad&render=explicit';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  private renderV2(): void {
    const container = document.getElementById('recaptcha-v2-container');
    if (container && window.grecaptcha) {
      this.widgetId = window.grecaptcha.render('recaptcha-v2-container', {
        sitekey: this.siteKey,
        callback: (token: string) => this.resolved.emit(token),
        'error-callback': () => this.error.emit(),
      });
    }
  }

  private loadV3Script(): void {
    void this.ensureV3Ready();
  }

  private ensureV3Ready(): Promise<void> {
    if (this.v3Ready || recaptchaV3Loaded || window.grecaptcha?.ready) {
      this.v3Ready = true;
      recaptchaV3Loaded = true;
      return Promise.resolve();
    }

    if (recaptchaV3ScriptPromise) {
      return recaptchaV3ScriptPromise.then(() => {
        this.v3Ready = true;
      });
    }

    recaptchaV3ScriptPromise = new Promise<void>((resolve, reject) => {
      const existingScript = document.querySelector<HTMLScriptElement>('script[data-recaptcha-v3]');

      window.onRecaptchaV3Load = () => {
        recaptchaV3Loaded = true;
        this.v3Ready = true;
        resolve();
      };

      if (existingScript) {
        existingScript.addEventListener('error', () => reject(new Error('Falha ao carregar o script do reCAPTCHA v3.')), {
          once: true,
        });
        return;
      }

      const script = document.createElement('script');
      script.src = `https://www.google.com/recaptcha/api.js?render=${this.siteKey}&onload=onRecaptchaV3Load`;
      script.async = true;
      script.defer = true;
      script.setAttribute('data-recaptcha-v3', 'true');
      script.addEventListener('error', () => reject(new Error('Falha ao carregar o script do reCAPTCHA v3.')), {
        once: true,
      });
      document.head.appendChild(script);
    }).catch((error) => {
      recaptchaV3ScriptPromise = null;
      throw error;
    });

    return recaptchaV3ScriptPromise;
  }
}
