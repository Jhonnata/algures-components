import {Component, input, model, output, signal} from '@angular/core';
import {CurrencyPipe} from '@angular/common';

export interface AsideTabsItem {
  id?: string | number;
  nome?: string;
}

@Component({
  selector: 'alg-aside-tabs-view',
  imports: [CurrencyPipe],
  templateUrl: './aside-tabs.component.html',
  styleUrl: './aside-tabs.component.css'
})
export class AsideTabsViewComponent {
  readonly closed = output<void>();
  readonly guid = signal(createId());
  readonly item = input<AsideTabsItem>({});
  readonly amount = input(83.09);
  readonly profit = model(83.09);

  close(): void {
    this.closed.emit();
  }
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `alg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
