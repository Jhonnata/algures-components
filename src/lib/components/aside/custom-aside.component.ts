import {booleanAttribute, Component, ComponentRef, computed, inject, input, OnDestroy} from '@angular/core';
import {NgClass} from '@angular/common';
import {CdkPortalOutlet, CdkPortalOutletAttachedRef} from '@angular/cdk/portal';
import {toSignal} from '@angular/core/rxjs-interop';
import {AsideService, AsideTarget} from './aside.service';

@Component({
  selector: 'alg-custom-aside',
  standalone: true,
  imports: [CdkPortalOutlet, NgClass],
  templateUrl: './custom-aside.component.html',
  styleUrl: './custom-aside.component.scss',
})
export class AlgCustomAsideComponent implements OnDestroy {
  readonly asideService = inject(AsideService);
  readonly target: AsideTarget = 'custom';
  readonly closeOnBackdrop = input(true, {transform: booleanAttribute});
  readonly closeLabel = input('Fechar painel');
  readonly entries = toSignal(this.asideService.entries$(this.target), {initialValue: []});
  readonly activeId = computed(() => this.entries().at(-1)?.id ?? null);
  readonly title = toSignal(this.asideService.customTitle, {initialValue: ''});
  readonly isOpen = computed(() => this.entries().length > 0);
  readonly panelWidth = computed(() => {
    this.entries();
    const size = this.asideService.getActiveConfig(this.target)?.size;
    const percentage = typeof size === 'string' ? size.match(/aside-comp-(\d+)/)?.[1] : null;
    return percentage ? `min(${percentage}vw, 100vw)` : 'min(34rem, 100vw)';
  });
  readonly panelPosition = computed<'left' | 'right'>(() => {
    this.entries();
    return this.asideService.getActiveConfig(this.target)?.position === 'left' ? 'left' : 'right';
  });
  readonly panelClassName = computed(() => {
    this.entries();
    return this.asideService.getActiveConfig(this.target)?.className ?? '';
  });

  close(): void {
    this.asideService.close(this.target);
  }

  onBackdropClick(): void {
    if (this.closeOnBackdrop()) this.close();
  }

  attached(event: CdkPortalOutletAttachedRef, entryId: string): void {
    this.asideService.attach(entryId, event as ComponentRef<any>, this.target);
  }

  ngOnDestroy(): void {
    this.asideService.destroy(this.target);
  }
}
