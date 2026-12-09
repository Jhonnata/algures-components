import {ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output} from '@angular/core';

export interface ClockOption {
  number: number;
  text: string;
  disabled: boolean;
}

interface ClockMark extends ClockOption {
  x: number;
  y: number;
  inner: boolean;
}

const SIZE = 208;
const OUTER = 86;
const INNER = 56;

/**
 * Mostrador de relógio do `alg-timepicker`: horas em dois anéis (1–12 fora; 13–23 e 00 dentro) ou minutos num anel.
 * Clicar ou arrastar o ponteiro escolhe; soltar avisa que a escolha terminou. Pelo teclado, setas e Enter.
 */
@Component({
  selector: 'alg-clock-dial',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clock-dial.component.html',
  styleUrl: './clock-dial.component.css',
})
export class ClockDialComponent {
  private readonly element: ElementRef<HTMLElement> = inject(ElementRef);

  readonly unit = input.required<'hour' | 'minute'>();
  /** Valores que podem ser escolhidos (os desabilitados aparecem apagados). */
  readonly options = input.required<readonly ClockOption[]>();
  readonly selected = input<number | null>(null);

  readonly changed = output<number>();
  readonly released = output<void>();

  private dragging = false;

  /** Números desenhados: todas as horas; nos minutos, de 5 em 5. */
  readonly marks = computed<ClockMark[]>(() => this.unit() === 'hour'
    ? this.options().map(option => this.place(option, option.number % 12 * 30, option.number === 0 || option.number > 12))
    : Array.from({length: 12}, (_, index) => {
      const number = index * 5;
      const option = this.options().find(item => item.number === number);
      return this.place({number, text: String(number).padStart(2, '0'), disabled: option?.disabled ?? true}, number * 6, false);
    }));

  /** Ponta do ponteiro, mesmo quando o valor fica entre dois números desenhados. */
  readonly hand = computed(() => {
    const value = this.selected();
    if (value === null) return null;
    const hour = this.unit() === 'hour';
    const angle = hour ? value % 12 * 30 : value * 6;
    return this.point(angle, hour && (value === 0 || value > 12) ? INNER : OUTER);
  });

  onPointerDown(event: PointerEvent): void {
    event.preventDefault();
    this.dragging = true;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.pickAt(event);
  }

  onPointerMove(event: PointerEvent): void {
    if (this.dragging) this.pickAt(event);
  }

  onPointerUp(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.released.emit();
  }

  /** Enter ou espaço num número (clique sem ponteiro). */
  onMarkClick(event: MouseEvent, mark: ClockMark): void {
    if (event.detail !== 0 || mark.disabled) return;
    this.changed.emit(mark.number);
    this.released.emit();
  }

  onKeydown(event: KeyboardEvent): void {
    const direction = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? 1
      : event.key === 'ArrowDown' || event.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    const allowed = this.options().filter(option => !option.disabled).map(option => option.number);
    if (!allowed.length) return;
    const index = allowed.indexOf(this.selected() ?? -1);
    const next = index < 0 ? allowed[0] : allowed[(index + direction + allowed.length) % allowed.length];
    this.changed.emit(next);
    this.element.nativeElement.querySelector<HTMLElement>('.dial')?.focus();
  }

  private pickAt(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const angle = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
    let value: number | undefined;
    if (this.unit() === 'hour') {
      const position = Math.round(angle / 30) % 12;
      const inner = Math.hypot(x, y) * SIZE / box.width < (OUTER + INNER) / 2;
      value = inner ? (position === 0 ? 0 : position + 12) : (position === 0 ? 12 : position);
    } else {
      const minute = angle / 6;
      const distance = (number: number) => Math.min(Math.abs(number - minute), 60 - Math.abs(number - minute));
      value = [...this.options()].sort((a, b) => distance(a.number) - distance(b.number))[0]?.number;
    }
    const option = this.options().find(item => item.number === value);
    if (option && !option.disabled && option.number !== this.selected()) this.changed.emit(option.number);
  }

  private place(option: ClockOption, angle: number, inner: boolean): ClockMark {
    return {...option, ...this.point(angle, inner ? INNER : OUTER), inner};
  }

  private point(angle: number, radius: number): {x: number; y: number} {
    const radians = angle * Math.PI / 180;
    return {x: SIZE / 2 + radius * Math.sin(radians), y: SIZE / 2 - radius * Math.cos(radians)};
  }
}
