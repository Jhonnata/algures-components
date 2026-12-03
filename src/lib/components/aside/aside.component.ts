import {Component, ComponentRef, computed, inject, OnDestroy} from '@angular/core';
import {CdkPortalOutlet, CdkPortalOutletAttachedRef} from '@angular/cdk/portal';
import {toSignal} from '@angular/core/rxjs-interop';
import {AsideService, AsideTarget} from './aside.service';

@Component({
  selector: 'aside[algAside]',
  standalone: true,
  imports: [CdkPortalOutlet],
  templateUrl: './aside.component.html',
  styleUrl: './aside.component.scss',
})
export class AlgAsideComponent implements OnDestroy {
  readonly asideService = inject(AsideService);
  readonly target: AsideTarget = 'main';
  readonly entries = toSignal(this.asideService.entries$(this.target), {initialValue: []});
  readonly activeId = computed(() => this.entries().at(-1)?.id ?? null);
  readonly title = toSignal(this.asideService.title, {initialValue: ''});

  asideClose(): void {
    this.asideService.close(this.target);
  }

  attached(event: CdkPortalOutletAttachedRef, entryId: string): void {
    this.asideService.attach(entryId, event as ComponentRef<any>, this.target);
  }

  ngOnDestroy(): void {
    this.asideService.destroy(this.target);
  }
}
