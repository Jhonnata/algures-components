import {
  AfterViewInit,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  inject,
  input, InputSignal,
  OnDestroy
} from '@angular/core';
import {FocusMonitor, FocusOrigin} from '@angular/cdk/a11y';


export type ButtonColor = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'light' | 'dark';

//TODO: Criar botões para tipos de ações já definidas.
export  type ActionType = 'edit' | 'delete';

export type LoadingType = 'border' | 'grow';
export type ButtonSize = 'xs' | 'sm' | 'lg' | undefined;
export type roundedType = 'end' | 'start' | undefined;
export type FS = '1' | '2' | '3' | '4' | '5' | '6' | undefined;

@Component({
  selector: '[alg-button]',
  imports: [],
  templateUrl: './button.component.html',
  styleUrl: './button.component.css',
  host: {
    '[attr.disabled]': 'disabled() || loading() ? "" : null',
    '[attr.aria-disabled]': 'disabled() || loading()',
    '[attr.aria-busy]': 'loading()',
    '[class]': 'buttonClass()'
  },
})
export class ButtonComponent implements AfterViewInit, OnDestroy {

  _elementRef = inject(ElementRef);
  private readonly _focusMonitor = inject(FocusMonitor);

  icon = input();
  color = input<ButtonColor>('primary');
  fsIcon = input<FS>(undefined, {alias: 'fs-icon'});
  size = input<ButtonSize>();
  class = input('');

  circle = input(false, {transform: booleanAttribute});
  rounded = input(false, {transform: booleanAttribute});
  roundedPosition = input<roundedType>(undefined, {alias: 'rounded-position'});
  outline = input(false, {transform: booleanAttribute});
  disabled = input(false, {transform: booleanAttribute});
  separated = input(false, {transform: booleanAttribute});
  hasBTNIcon = input(null, {transform: booleanAttribute, alias: 'btn-icon'});
  btnHover = input(null, {transform: booleanAttribute, alias: 'btn-hover'});
  btnLink = input(null, {transform: booleanAttribute, alias: 'btn-link'});


  loading = input(false);
  loadingType = input('default', {alias: 'loading-type'});
  loadingMessage = input('Carregando...', {alias: 'loading-message'});

  loadingClass = computed(() => this.loadingType() === 'grow'
    ? 'spinner-grow spinner-grow-sm'
    : 'spinner-border spinner-border-sm');

  buttonClass = computed(() => {
    const classes = [];
    classes.push(`btn`);
    if (!this.btnLink()) {
      classes.push(`btn${this.outline() ? '-outline' : ''}-${this.color()}`);
    }
    if (this.size()) classes.push(`btn-${this.size()}`);
    if (this.rounded()) classes.push('rounded-pill');
    if (this.roundedPosition()) classes.push(`rounded-${this.roundedPosition()}`);
    if (this.circle()) classes.push('rounded-circle');
    if (this.hasBTNIcon()) classes.push('btn-icon');
    if (this.btnHover()) classes.push('btn-hover');
    if (this.btnLink()) classes.push('btn-link');
    if (this.separated()) classes.push('hstack gap-2');
    if (this.class()) classes.push(this.class());
    return classes.join(' ');
  });

  ngAfterViewInit() {
    this._focusMonitor.monitor(this._elementRef, true);
  }

  ngOnDestroy() {
    this._focusMonitor.stopMonitoring(this._elementRef);
  }

  focus(origin: FocusOrigin = 'program', options?: FocusOptions) {
    if (origin) {
      this._focusMonitor.focusVia(this._elementRef.nativeElement, origin, options);
    } else {
      this._elementRef.nativeElement.focus(options);
    }
  }
}
