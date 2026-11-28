import {Component, input, TemplateRef, viewChild} from '@angular/core';

@Component({
  selector: 'alg-tab-item',
  standalone: true,
  imports: [],
  templateUrl: './tab-item.html',
  styleUrl: './tab-item.scss',
})
export class TabItem {
  label = input('');
  icon = input('');
  content = viewChild.required<TemplateRef<unknown>>('tabContent');
}
