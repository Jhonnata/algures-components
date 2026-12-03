import {Component, computed, effect, input, model, OnDestroy, Optional, output, Self, signal} from '@angular/core';
import {ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule} from '@angular/forms';
import {Subscription} from 'rxjs';

type AnyItem = Record<string, any>;

@Component({
  selector: 'alg-select-search',
  standalone: true,
  templateUrl: './select-search.component.html',
  styleUrls: ['./select-search.component.css'],
  imports: [ReactiveFormsModule],
})
export class SelectSearch implements ControlValueAccessor, OnDestroy {
  readonly data = input<AnyItem[]>([]);
  readonly value = model<any>('');
  readonly appearance = input<'fill' | 'outline'>('fill');
  readonly label = input('Label');
  readonly placeholderLabel = input('Search...');
  readonly noEntriesFoundLabel = input('Not found');
  readonly error = input('');
  readonly required = input(false);
  readonly optionLabel = input<string[]>(['name']);
  readonly optionValue = input('id');
  readonly selectionChange = output<any>();

  readonly dropDownCtrl = new FormControl<any>(null);
  readonly dropDownFilterCtrl = new FormControl<string>('');
  private readonly search = signal('');
  readonly filteredList = computed(() => {
    const term = normalizeText(this.search().trim());
    const list = this.data();
    if (!term || term.length <= 2) return list;
    return list.filter(item => normalizeText(this.getOptionLabel(item)).includes(term)
      || String(this.getValue(item) ?? '').toLowerCase().includes(term));
  });

  private readonly subscriptions: Subscription[] = [];
  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(@Self() @Optional() public ngControl: NgControl | null) {
    if (ngControl) ngControl.valueAccessor = this;
    effect(() => {
      const value = this.value();
      if (this.dropDownCtrl.value !== value) {
        this.dropDownCtrl.setValue(value, {emitEvent: false});
      }
    });
    this.subscriptions.push(
      this.dropDownFilterCtrl.valueChanges.subscribe(value => this.search.set(value ?? '')),
      this.dropDownCtrl.valueChanges.subscribe(value => {
        this.value.set(value);
        this.onChange(value);
        this.selectionChange.emit(value);
      }),
    );
  }

  ngOnDestroy(): void { this.subscriptions.forEach(subscription => subscription.unsubscribe()); }

  trackByFn = (_index: number, item: AnyItem): string => String(this.getValue(item) ?? _index);
  getOptionValue(item: AnyItem): any { return this.getValue(item); }
  getOptionLabel(item: AnyItem): string {
    return this.optionLabel().map(field => String(item?.[field] ?? '')).filter(Boolean).join(' - ');
  }
  private getValue(item: AnyItem): any { return item?.[this.optionValue()]; }

  writeValue(value: any): void { this.value.set(value); }
  registerOnChange(fn: (value: any) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void {
    if (disabled) {
      this.dropDownCtrl.disable({emitEvent: false});
      this.dropDownFilterCtrl.disable({emitEvent: false});
    } else {
      this.dropDownCtrl.enable({emitEvent: false});
      this.dropDownFilterCtrl.enable({emitEvent: false});
    }
  }
  markTouched(): void { this.onTouched(); }
}

function normalizeText(value: string): string {
  return (value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
