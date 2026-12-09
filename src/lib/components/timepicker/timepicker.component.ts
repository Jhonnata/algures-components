import {
  booleanAttribute, Component, computed, ElementRef, forwardRef, inject, input, linkedSignal, model, numberAttribute,
  OnDestroy, PLATFORM_ID, Renderer2, signal, TemplateRef, ViewChild, ViewContainerRef,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {Overlay, OverlayRef} from '@angular/cdk/overlay';
import {TemplatePortal} from '@angular/cdk/portal';
import {InputComponent, InputMode, InputSize} from '../input/input.component';
import {formatTime, parseTime} from './timepicker.time';
import {ClockDialComponent} from './clock-dial/clock-dial.component';

export type TimepickerVariant = 'list' | 'clock';

/**
 * Seletor de horas: a pessoa digita ou escolhe na lista de horas e minutos (ou no relógio, com `variant="clock"`).
 * O valor é o texto "HH:mm" (ou `null`).
 * Funciona com `[value]`/`(valueChange)` ou `ngModel`.
 *
 * @example <alg-timepicker label="Hora" input-mode="floating-label" [minute-step]="15" [(value)]="time" />
 */
@Component({
  selector: 'alg-timepicker',
  standalone: true,
  imports: [InputComponent, ClockDialComponent],
  templateUrl: './timepicker.component.html',
  styleUrl: './timepicker.component.css',
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AlguresTimepickerComponent), multi: true}],
})
export class AlguresTimepickerComponent implements ControlValueAccessor, OnDestroy {
  private readonly overlay = inject(Overlay);
  private readonly renderer = inject(Renderer2);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  @ViewChild('host', {static: true}) private hostRef!: ElementRef<HTMLElement>;
  @ViewChild('panel', {static: true}) private panelTemplate!: TemplateRef<unknown>;
  private overlayRef: OverlayRef | null = null;

  readonly value = model<string | null>(null);

  readonly label = input('');
  readonly placeholder = input('hh:mm');
  readonly inputMode = input<InputMode>('default', {alias: 'input-mode'});
  readonly inputSize = input<InputSize>('md', {alias: 'input-size'});
  readonly errorMessage = input('', {alias: 'error-message'});
  readonly disabled = input(false, {transform: booleanAttribute});
  readonly clearable = input(false, {transform: booleanAttribute});
  /** Como escolher no painel: colunas de hora e minuto ou mostrador de relógio. */
  readonly variant = input<TimepickerVariant>('list');
  /** De quantos em quantos minutos a lista anda (digitando, qualquer minuto vale). */
  readonly minuteStep = input(5, {alias: 'minute-step', transform: numberAttribute});
  readonly minTime = input<string | null>(null, {alias: 'min-time'});
  readonly maxTime = input<string | null>(null, {alias: 'max-time'});
  readonly modalParent = input<string | null>(null, {alias: 'modal-parent'});

  readonly opened = signal(false);
  /** No relógio, primeiro a hora e depois os minutos. */
  readonly clockUnit = signal<'hour' | 'minute'>('hour');
  private readonly formDisabled = signal(false);
  readonly isDisabled = computed(() => this.disabled() || this.formDisabled());

  private readonly selected = computed(() => parseTime(this.value()));
  readonly selectedHour = computed(() => this.selected() === null ? null : Number(this.selected()!.slice(0, 2)));
  readonly selectedMinute = computed(() => this.selected() === null ? null : Number(this.selected()!.slice(3)));
  readonly hourText = computed(() => this.selected()?.slice(0, 2) ?? '--');
  readonly minuteText = computed(() => this.selected()?.slice(3) ?? '--');
  /** Texto do campo: acompanha o valor, mas aceita o que está sendo digitado. */
  readonly draft = linkedSignal(() => this.selected() ?? '');

  readonly hours = computed(() => Array.from({length: 24}, (_, hour) => ({
    number: hour,
    text: String(hour).padStart(2, '0'),
    disabled: !this.minutesOf(hour).some(minute => this.isAllowed(formatTime(hour, minute))),
  })));

  readonly minutes = computed(() => {
    const hour = this.selectedHour();
    const list = this.minutesOf(hour);
    return list.map(minute => ({
      number: minute,
      text: String(minute).padStart(2, '0'),
      disabled: hour !== null && !this.isAllowed(formatTime(hour, minute)),
    }));
  });

  private onChange: (value: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  open(): void {
    if (this.isDisabled() || this.opened()) return;
    this.opened.set(true);
    this.clockUnit.set('hour');
    this.attach();
  }

  close(): void {
    if (!this.opened()) return;
    this.opened.set(false);
    this.overlayRef?.dispose();
    this.overlayRef = null;
    this.onTouched();
  }

  pickHour(hour: number): void {
    const minutes = this.minutesOf(hour).filter(minute => this.isAllowed(formatTime(hour, minute)));
    const current = this.selectedMinute() ?? 0;
    const minute = this.isAllowed(formatTime(hour, current)) ? current : minutes[0];
    if (minute !== undefined) this.commit(formatTime(hour, minute));
  }

  pickMinute(minute: number): void {
    if (this.setMinute(minute)) this.finish();
  }

  setMinute(minute: number): boolean {
    const hour = this.selectedHour() ?? this.hours().find(item => !item.disabled)?.number ?? 0;
    const time = formatTime(hour, minute);
    if (!this.isAllowed(time)) return false;
    this.commit(time);
    return true;
  }

  /** Soltou o ponteiro do relógio: depois da hora vêm os minutos; depois dos minutos, fecha. */
  onClockReleased(): void {
    if (this.selected() === null) return;
    if (this.clockUnit() === 'minute') {
      this.finish();
      return;
    }
    this.clockUnit.set('minute');
    this.focusPanel();
  }

  finish(): void {
    this.close();
    this.focusField();
  }

  now(): void {
    const date = new Date();
    const time = formatTime(date.getHours(), date.getMinutes());
    if (!this.isAllowed(time)) return;
    this.commit(time);
    this.finish();
  }

  clear(event: Event): void {
    event.stopPropagation();
    this.commit(null);
  }

  /** Fim da digitação (Enter ou saída do campo): vale o horário entendido; o que não for horário volta ao anterior. */
  commitText(): void {
    const text = this.draft().trim();
    if (!text) {
      if (this.selected() !== null) this.commit(null);
      return;
    }
    const time = parseTime(text);
    if (time !== null && this.isAllowed(time) && time !== this.selected()) this.commit(time);
    this.draft.set(this.selected() ?? '');
  }

  onFieldKeydown(event: KeyboardEvent): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.open();
      this.focusPanel();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this.commitText();
      this.close();
    } else if (event.key === 'Escape' && this.opened()) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (event.key === 'Tab') {
      this.close();
    }
  }

  onPanelKeydown(event: KeyboardEvent): void {
    const current = event.target as HTMLElement;
    const column = current.closest<HTMLElement>('.column');
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      this.focusField();
    } else if (column && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const options = [...column.querySelectorAll<HTMLButtonElement>('.option:not(:disabled)')];
      const index = options.indexOf(current as HTMLButtonElement) + (event.key === 'ArrowUp' ? -1 : 1);
      options[(index + options.length) % options.length]?.focus();
    } else if (column && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      this.focusColumn(event.key === 'ArrowLeft' ? 0 : 1);
    }
  }

  writeValue(value: string | null): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }

  ngOnDestroy(): void {
    this.overlayRef?.dispose();
  }

  private commit(value: string | null): void {
    this.value.set(value);
    this.draft.set(value ?? '');
    this.onChange(value);
  }

  private isAllowed(time: string): boolean {
    const min = parseTime(this.minTime());
    const max = parseTime(this.maxTime());
    return (min === null || time >= min) && (max === null || time <= max);
  }

  /** Minutos da lista; um minuto digitado fora do passo também aparece, para ficar marcado. */
  private minutesOf(hour: number | null): number[] {
    const step = Math.min(Math.max(Math.trunc(this.minuteStep()) || 1, 1), 60);
    const list = Array.from({length: Math.ceil(60 / step)}, (_, index) => index * step);
    const current = this.selectedMinute();
    if (current !== null && hour === this.selectedHour() && !list.includes(current)) {
      list.push(current);
      list.sort((a, b) => a - b);
    }
    return list;
  }

  private attach(): void {
    if (!this.isBrowser) return;
    const host = this.hostRef.nativeElement;
    const overlayRef = this.overlay.create({
      positionStrategy: this.overlay.position()
        .flexibleConnectedTo(host.querySelector<HTMLElement>('input') ?? host)
        .withFlexibleDimensions(false)
        .withPush(true)
        .withPositions([
          {originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 6},
          {originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -6},
        ]),
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      disposeOnNavigation: true,
    });
    this.overlayRef = overlayRef;
    overlayRef.attach(new TemplatePortal(this.panelTemplate, this.viewContainerRef)).detectChanges();
    const parent = this.resolveModalParent();
    if (parent !== overlayRef.hostElement.parentElement) this.renderer.appendChild(parent, overlayRef.hostElement);
    overlayRef.outsidePointerEvents().subscribe(event => {
      const target = event.target as Node | null;
      if (!target || !host.contains(target)) this.close();
    });
    setTimeout(() => this.scrollToSelected());
  }

  private resolveModalParent(): HTMLElement {
    const raw = (this.modalParent() ?? '').trim();
    if (!raw) return this.hostRef.nativeElement;
    if (raw.toLowerCase() === 'body' || raw.toLowerCase() === 'document.body') return document.body;
    return (raw.startsWith('#') ? null : document.getElementById(raw))
      ?? document.querySelector<HTMLElement>(raw)
      ?? this.hostRef.nativeElement;
  }

  private scrollToSelected(): void {
    for (const column of this.overlayRef?.overlayElement.querySelectorAll<HTMLElement>('.options') ?? []) {
      const option = column.querySelector<HTMLElement>('[aria-pressed="true"]')
        ?? column.querySelector<HTMLElement>('.option:not(:disabled)');
      if (option) column.scrollTop = option.offsetTop - (column.clientHeight - option.offsetHeight) / 2;
    }
  }

  /** Leva o foco do teclado para dentro do painel. */
  private focusPanel(): void {
    if (this.variant() === 'list') {
      this.focusColumn(0);
      return;
    }
    setTimeout(() => {
      const dial = this.overlayRef?.overlayElement.querySelector<HTMLElement>('.dial');
      (dial?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? dial)?.focus();
    });
  }

  private focusColumn(index: number): void {
    setTimeout(() => {
      const column = this.overlayRef?.overlayElement.querySelectorAll<HTMLElement>('.column')[index];
      (column?.querySelector<HTMLElement>('[aria-pressed="true"]')
        ?? column?.querySelector<HTMLElement>('.option:not(:disabled)'))?.focus();
    });
  }

  private focusField(): void {
    this.hostRef.nativeElement.querySelector<HTMLInputElement>('input')?.focus();
  }
}
