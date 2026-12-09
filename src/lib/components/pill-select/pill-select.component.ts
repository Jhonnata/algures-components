import {booleanAttribute, ChangeDetectionStrategy, Component, computed, forwardRef, input, model, signal} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';

/**
 * Escolha em botões "pill", para poucas opções (ex.: Sim/Não, Positivo/Negativo, Mês/Semana/Dia).
 * Funciona com `[value]`/`(valueChange)` ou `ngModel`. Com `allow-clear`, clicar de novo na opção marcada
 * (ou em "Limpar") desfaz a escolha e o valor volta a ser `null`.
 *
 * @example <alg-pill-select label="Retorno" [data]="returns" allow-clear [(value)]="status" />
 */
@Component({
  selector: 'alg-pill-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pill-select.component.html',
  styleUrl: './pill-select.component.css',
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => PillSelectComponent), multi: true}],
})
export class PillSelectComponent implements ControlValueAccessor {
  readonly data = input.required<readonly any[]>();
  readonly fieldValue = input('id', {alias: 'field-value'});
  readonly fieldText = input('text', {alias: 'field-text'});
  /** Título acima dos botões; também é o nome do grupo para leitores de tela. */
  readonly label = input('');
  readonly allowClear = input(false, {alias: 'allow-clear', transform: booleanAttribute});
  readonly clearLabel = input('Limpar', {alias: 'clear-label'});
  readonly disabled = input(false, {transform: booleanAttribute});
  readonly value = model<any>(null);

  private readonly formDisabled = signal(false);
  readonly isDisabled = computed(() => this.disabled() || this.formDisabled());
  readonly options = computed(() => this.data().map(item => ({id: item[this.fieldValue()], text: String(item[this.fieldText()])})));
  readonly canClear = computed(() => this.allowClear() && !this.isDisabled() && this.value() !== null && this.value() !== undefined && this.value() !== '');

  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  pick(id: unknown): void {
    if (this.isDisabled()) return;
    if (this.value() === id) {
      if (this.allowClear()) this.clear();
      return;
    }
    this.commit(id);
  }

  clear(): void {
    this.commit(null);
  }

  writeValue(value: unknown): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: any) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }

  private commit(value: unknown): void {
    this.value.set(value);
    this.onChange(value);
    this.onTouched();
  }
}
