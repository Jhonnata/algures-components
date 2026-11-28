import {
  Component,
  contentChildren,
  input,
  model,
} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {TabItem} from './tab-item/tab-item';

@Component({
  selector: 'alg-tabs',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './tabs.html',
  styleUrl: './tabs.scss',
})
export class Tabs {
  theme = input('pill');
  active = model(0);
  tabItems = contentChildren(TabItem);

  selectedTab = () => this.tabItems()[this.active()] ?? null;

  selectTab(index: number) {
    this.active.set(index);
  }
}
