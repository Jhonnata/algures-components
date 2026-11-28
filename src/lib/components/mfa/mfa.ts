import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  ViewContainerRef
} from '@angular/core';
import {Overlay, OverlayRef} from '@angular/cdk/overlay';
import {TemplatePortal} from '@angular/cdk/portal';
import UnipValidation from '@nifty/shared-core/validators/alg-validation';
import {MfaAuthService, MfaSession} from '@nifty/shared-core/services/mfa-auth.service';
import {MfaStore} from './state/mfa.store';

@Component({
  selector: 'alg-mfa',
  standalone: true,
  templateUrl: './mfa.html',
  styleUrl: './mfa.css',
  providers: [MfaStore],
})
export class MfaComponent {
  readonly cpf = input<string | null>(null);
  readonly validated = output<MfaSession>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly overlay = inject(Overlay);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly auth = inject(MfaAuthService);

  readonly store = inject(MfaStore);
  readonly modalTemplate = viewChild<TemplateRef<unknown>>('mfaModalTemplate');

  private readonly lastCheckedCpf = signal<string | null>(null);
  private readonly lastEmittedKey = signal<string | null>(null);
  private overlayRef: OverlayRef | null = null;

  constructor() {
    effect(() => {
      const rawCpf = this.cpf();
      const cpf = this.normalizeCpf(rawCpf);

      if (!cpf || cpf.length !== 11 || !UnipValidation.validCPF(cpf)) {
        untracked(() => {
          this.lastCheckedCpf.set(null);
          this.store.reset();
        });
        return;
      }

      const currentSession = this.auth.currentSessionForCpf(cpf);
      if (currentSession) {
        untracked(() => this.emitValidated(currentSession));
        return;
      }

      if (this.auth.applicant()?.cpf && this.auth.applicant()?.cpf !== cpf) {
        untracked(() => this.auth.clear());
      }

      if (this.lastCheckedCpf() === cpf) {
        return;
      }

      untracked(() => {
        this.lastCheckedCpf.set(cpf);
        this.store.reset();
        this.store.checkCpf({cpf});
      });
    });

    effect(() => {
      const session = this.store.session();
      if (!session?.accessToken) {
        return;
      }

      untracked(() => this.emitValidated(session));
    });

    effect(() => {
      const isOpen = this.store.modalOpen();
      const template = this.modalTemplate();
      if (!template) {
        return;
      }

      if (isOpen) {
        this.openOverlay(template);
        return;
      }

      this.closeOverlay();
    });

    this.destroyRef.onDestroy(() => this.disposeOverlay());
  }

  onChannelChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.store.setChannel(target?.value === 'email' ? 'email' : 'sms');
  }

  onCodeInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.store.setCode(`${target?.value ?? ''}`);
  }

  sendCode(): void {
    const cpf = this.normalizeCpf(this.cpf());
    if (!cpf) {
      return;
    }

    this.store.requestCode({cpf});
  }

  verifyCode(): void {
    const cpf = this.normalizeCpf(this.cpf());
    if (!cpf) {
      return;
    }

    this.store.verifyCode({cpf});
  }

  private emitValidated(session: MfaSession): void {
    const sessionCpf = this.normalizeCpf(session.applicant?.cpf);
    const emissionKey = `${sessionCpf ?? ''}:${session.accessToken}`;
    if (!session.accessToken || this.lastEmittedKey() === emissionKey) {
      return;
    }

    this.lastEmittedKey.set(emissionKey);
    this.validated.emit(session);
    this.store.clearSession();
  }

  private openOverlay(template: TemplateRef<unknown>): void {
    if (!this.overlayRef) {
      this.overlayRef = this.overlay.create({
        hasBackdrop: true,
        backdropClass: 'cdk-overlay-dark-backdrop',
        disposeOnNavigation: true,
        scrollStrategy: this.overlay.scrollStrategies.block(),
        positionStrategy: this.overlay.position().global().centerHorizontally().centerVertically(),
      });
    }

    if (this.overlayRef.hasAttached()) {
      return;
    }

    this.overlayRef.attach(new TemplatePortal(template, this.viewContainerRef));
  }

  private closeOverlay(): void {
    if (!this.overlayRef?.hasAttached()) {
      return;
    }

    this.overlayRef.detach();
  }

  private disposeOverlay(): void {
    this.overlayRef?.dispose();
    this.overlayRef = null;
  }

  private normalizeCpf(value: string | null | undefined): string | null {
    const digits = `${value ?? ''}`.replace(/\D/g, '');
    return digits || null;
  }
}
