import {Component, inject, input, model} from '@angular/core';
import {AsideService} from '@nifty/shared-core/services/aside.service';
import {AsideTabsViewComponent} from './aside-tabs-view.component';
import {AsideTabsItem} from './aside-tabs-view.component';

@Component({
  selector: 'alg-aside-tabs',
  imports: [AsideTabsViewComponent],
  template: `
    <alg-aside-tabs-view
      [item]="item()"
      [amount]="amount()"
      [(profit)]="profit"
      (closed)="close()"
    />
  `,
  styleUrl: './aside-tabs.component.css'
})
export class AsideTabsComponent {
    readonly asideService = inject(AsideService);
    readonly item = input<AsideTabsItem>({});
    readonly amount = input(83.09);
    readonly profit = model(83.09);

    close(): void {
      const itemId = this.item().id;
      if (itemId != null) {
        this.asideService.closeByContentId(itemId);
      }
    }
}
