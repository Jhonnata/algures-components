import {
  booleanAttribute,
  Component,
  computed,
  effect,
  EventEmitter,
  forwardRef,
  input, model,
  output,
  signal
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';

@Component({
  selector: 'alg-toggle-switch',
  imports: [],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ToggleSwitchComponent),
      multi: true
    }
  ],
  styles:`
    .form-switch {
      padding-left: 2.75em !important;
    }

    .form-check {
      padding-left: 2.75em !important;
    }
  `,
  template: `
    <div class="form-check form-switch">
      <input class="form-check-input "
             type="checkbox"
             role="switch"
             [id]="id()"
             [checked]="checkedState()"
             [disabled]="disabled()"
             (change)="onToggle($event)"
             (blur)="onTouched()"
      >
      @if (label()) {
        <label class="form-check-label ps-1  d-none d-md-flex align-items-center" [for]="id()">
          {{ label() }}
          <ng-content select="label"></ng-content>
        </label>
      } @else {
        <label class="form-check-label ps-1 text-xs  d-none d-md-flex align-items-center" [for]="id()">
          {{ checkedState() ? 'ativo' : 'inativo' }}
        </label>
        <ng-content/>
      }
    </div>
  `
})
export class ToggleSwitchComponent implements ControlValueAccessor {

  label = input<string>('');
  id = signal<string>(createId());
  disabled = input<boolean, string | boolean>(false, {transform: booleanAttribute});
  checked = model<boolean>(false);

  checkedState = computed(()=>{
          return this.checked();
  });
  changed = output<boolean>();

  private onChange: (value: boolean) => void = () => {
  };
  protected onTouched: () => void = () => {
  };

  constructor() {
    effect(() => {
      // You can add side effects when checked() value changes
      // Example: log state changes, update analytics, etc.
    });
  }

  onToggle(event: Event): void {
    if (this.disabled()) return;
    const isChecked = (event.target as HTMLInputElement).checked;
    this.checked.set(isChecked);
    this.onChange(isChecked);
    this.changed.emit(isChecked);
  }

  setDisabledState(isDisabled: boolean): void {
    if (typeof this.disabled === 'function' && 'set' in this.disabled) {
      (this.disabled as any).set(isDisabled);
    }
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  writeValue(value: boolean): void {
    this.checked.set(value)
  }

}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `alg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
