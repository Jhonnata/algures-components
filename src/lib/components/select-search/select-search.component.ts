import {Component, EventEmitter, Input, OnDestroy, Optional, Output, Self, signal, computed} from '@angular/core';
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
  private readonly _data = signal<AnyItem[]>([]);
  @Input()
  get data(): AnyItem[] { return this._data(); }
  set data(value: AnyItem[] | null | undefined) { this._data.set(value ?? []); }

  private readonly _value = signal<any>('');
  @Input()
  get value(): any { return this._value(); }
  set value(value: any) {
    this._value.set(value);
    this.dropDownCtrl.setValue(value, {emitEvent: false});
  }

  @Input() appearance: 'fill' | 'outline' = 'fill';
  @Input() label = 'Label';
  @Input() placeholderLabel = 'Search...';
  @Input() noEntriesFoundLabel = 'Not found';
  @Input() error = '';
  @Input() required = false;
  @Input() optionLabel: string[] = ['name'];
  @Input() optionValue: string = 'id';

  @Output() readonly selectionChange = new EventEmitter<any>();

  readonly dropDownCtrl = new FormControl<any>(null);
  readonly dropDownFilterCtrl = new FormControl<string>('');
  private readonly search = signal('');
  readonly filteredList = computed(() => {
    const term = normalizeText(this.search().trim());
    const list = this._data();
    if (!term || term.length <= 2) return list;
    return list.filter(item => normalizeText(this.getOptionLabel(item)).includes(term)
      || String(this.getValue(item) ?? '').toLowerCase().includes(term));
  });

  private readonly subscriptions: Subscription[] = [];
  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(@Self() @Optional() public ngControl: NgControl | null) {
    if (ngControl) ngControl.valueAccessor = this;
    this.subscriptions.push(
      this.dropDownFilterCtrl.valueChanges.subscribe(value => this.search.set(value ?? '')),
      this.dropDownCtrl.valueChanges.subscribe(value => {
        this._value.set(value);
        this.onChange(value);
        this.selectionChange.emit(value);
      }),
    );
  }

  ngOnDestroy(): void { this.subscriptions.forEach(subscription => subscription.unsubscribe()); }

  trackByFn = (_index: number, item: AnyItem): string => String(this.getValue(item) ?? _index);
  getOptionValue(item: AnyItem): any { return this.getValue(item); }
  getOptionLabel(item: AnyItem): string {
    return this.optionLabel.map(field => String(item?.[field] ?? '')).filter(Boolean).join(' - ');
  }
  private getValue(item: AnyItem): any { return item?.[this.optionValue]; }

  writeValue(value: any): void { this.value = value; }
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
