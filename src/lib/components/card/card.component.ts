import {
  AfterContentInit,
  booleanAttribute,
  Component,
  computed, ContentChildren,
  input, QueryList, signal,
} from '@angular/core';
import {TogglerDirective} from '../shared/toggler.directive';

import {Directive} from '@angular/core';

@Directive({
  selector: '[alg-card-body]',
  standalone: true,
})
export class CardBodyDirective {
}

@Directive({
  selector: '[alg-toolbar-start]',
  standalone: true,
})
export class ToolbarStartDirective {
}

@Directive({
  selector: '[alg-toolbar-end]',
  standalone: true,
})
export class ToolbarEndDirective {
}

export type CardColor = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'light' | 'dark' | string;
export type TextColor =
  'primary'
  | 'secondary'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'light'
  | 'dark'
  | 'white'
  | 'muted'
  | string;
export type CardSize = 'sm' | 'lg';

@Component({
  selector: 'alg-card',
  imports: [
    TogglerDirective
  ],
  templateUrl: './card.component.html',
  styleUrl: './card.component.css'
})
export class CardComponent implements AfterContentInit {

  id = Math.random().toString(36).substr(2, 9);
  collapseId = `cardCollapse_${this.id}`;

  title = input('');
  color = input<CardColor>();
  textColor = input<TextColor>('', {alias: 'text-color'});
  outline = input(false, {transform: booleanAttribute});
  toolbar = input(false, {transform: booleanAttribute});
  collapsible = input(false, {transform: booleanAttribute});
  fullscreen = input(false, {transform: booleanAttribute});
  fullpage = input(false, {transform: booleanAttribute});
  dismiss = input(false, {transform: booleanAttribute});
  header = input(false, {transform: booleanAttribute});
  collapseIconOpen = input('psi-min');
  collapseIconClose = input('psi-max');
  class = input('');

  @ContentChildren(CardBodyDirective) contentBody!: QueryList<CardBodyDirective>;
  @ContentChildren(ToolbarStartDirective) contentToolbarStart!: QueryList<ToolbarStartDirective>;
  @ContentChildren(ToolbarEndDirective) contentToolbarEnd!: QueryList<ToolbarEndDirective>;

  hasCardBody = signal(false);
  hasToolbarStart = signal(false);
  hasToolbarEnd = signal(false);


  shouldCardBody = computed(() => this.hasCardBody());
  shouldToolbar = computed(() => this.hasToolbarStart() || this.hasToolbarEnd() || this.toolbar() || this.fullpage() || this.dismiss() || this.fullscreen());
  classList = computed(() => {
    const classes = [];
    classes.push(`card`);
    if (this.color()) classes.push(`bg-${this.color()}`);
    if (this.textColor()) classes.push(`text-${this.textColor()}`);
    if (this.class()) classes.push(this.class());
    return classes.join(' ');
  });


  ngAfterContentInit() {
    if (this.contentBody?.length > 0) {
      this.hasCardBody.set(true);
    }
    if (this.contentToolbarStart?.length > 0) {
      this.hasToolbarStart.set(true);
    }
    if (this.contentToolbarEnd?.length > 0) {
      this.hasToolbarEnd.set(true);
    }
  }
}
