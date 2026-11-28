import {booleanAttribute, Component, ComponentRef, input, OnDestroy, OnInit} from '@angular/core';
import {NgClass} from '@angular/common';
import {CdkPortalOutlet, CdkPortalOutletAttachedRef} from '@angular/cdk/portal';
import {Subscription} from 'rxjs';
import {AsideEntry, AsideService, AsideTarget} from './aside.service';

@Component({
  selector: 'alg-custom-aside',
  standalone: true,
  imports: [CdkPortalOutlet, NgClass],
  templateUrl: './custom-aside.component.html',
  styleUrl: './custom-aside.component.scss',
})
export class AlgCustomAsideComponent implements OnInit, OnDestroy {
  entries: AsideEntry[] = [];
  activeId: string | null = null;
  title = '';
  readonly target: AsideTarget = 'custom';
  readonly closeOnBackdrop = input(true, {transform: booleanAttribute});
  readonly closeLabel = input('Fechar painel');
  private entriesSubscription?: Subscription;

  constructor(readonly asideService: AsideService) {}

  get isOpen(): boolean {
    return this.entries.length > 0;
  }

  get panelWidth(): string {
    const size = this.asideService.getActiveConfig(this.target)?.size;
    const percentage = typeof size === 'string' ? size.match(/aside-comp-(\d+)/)?.[1] : null;
    return percentage ? `min(${percentage}vw, 100vw)` : 'min(34rem, 100vw)';
  }

  get panelPosition(): 'left' | 'right' {
    return this.asideService.getActiveConfig(this.target)?.position === 'left' ? 'left' : 'right';
  }

  get panelClassName(): string {
    return this.asideService.getActiveConfig(this.target)?.className ?? '';
  }

  ngOnInit(): void {
    this.entriesSubscription = this.asideService.entries$(this.target).subscribe(entries => {
      this.entries = entries;
      this.activeId = entries.at(-1)?.id ?? null;
      this.title = this.asideService.getTitle(this.target);
    });
  }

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
    this.entriesSubscription?.unsubscribe();
    this.asideService.destroy(this.target);
  }
}
