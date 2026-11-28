import {Component, ComponentRef, OnDestroy, OnInit} from '@angular/core';
import {CdkPortalOutlet, CdkPortalOutletAttachedRef} from '@angular/cdk/portal';
import {Subscription} from 'rxjs';
import {AsideEntry, AsideService, AsideTarget} from './aside.service';

@Component({
  selector: 'aside[algAside]',
  standalone: true,
  imports: [CdkPortalOutlet],
  templateUrl: './aside.component.html',
  styleUrl: './aside.component.scss',
})
export class AlgAsideComponent implements OnInit, OnDestroy {
  entries: AsideEntry[] = [];
  activeId: string | null = null;
  title = '';
  readonly target: AsideTarget = 'main';
  private entriesSubscription?: Subscription;

  constructor(readonly asideService: AsideService) {}

  ngOnInit(): void {
    this.entriesSubscription = this.asideService.entries$(this.target).subscribe(entries => {
      this.entries = entries;
      this.activeId = entries.at(-1)?.id ?? null;
      this.title = this.asideService.getTitle(this.target);
    });
  }

  asideClose(): void {
    this.asideService.close(this.target);
  }

  attached(event: CdkPortalOutletAttachedRef, entryId: string): void {
    this.asideService.attach(entryId, event as ComponentRef<any>, this.target);
  }

  ngOnDestroy(): void {
    this.entriesSubscription?.unsubscribe();
    this.asideService.destroy(this.target);
  }
}
