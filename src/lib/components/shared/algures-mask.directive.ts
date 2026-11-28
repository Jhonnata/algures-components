import {Directive, ElementRef, forwardRef, inject, input, OnChanges, Renderer2} from '@angular/core';
import {AbstractControl, ControlValueAccessor, NG_VALIDATORS, NG_VALUE_ACCESSOR, ValidationErrors, Validator} from '@angular/forms';

interface MaskToken {
  pattern: RegExp;
  optional?: boolean;
  transform?: (char: string) => string;
}

/** Mesmos símbolos do ngx-mask: 0 = dígito, 9 = dígito opcional, A = letra ou dígito, S = letra, U = maiúscula, L = minúscula. */
const TOKENS: Record<string, MaskToken> = {
  '0': {pattern: /\d/},
  '9': {pattern: /\d/, optional: true},
  'A': {pattern: /[a-zA-Z0-9]/},
  'S': {pattern: /[a-zA-Z]/},
  'U': {pattern: /[a-zA-Z]/, transform: (c) => c.toUpperCase()},
  'L': {pattern: /[a-zA-Z]/, transform: (c) => c.toLowerCase()},
};

interface Masked {
  display: string;
  raw: string;
}

/**
 * Máscara de digitação (substitui o `ngx-mask` no `input-box`).
 *
 * - O formulário recebe o valor sem os caracteres especiais (ex.: `12345678901` para `000.000.000-00`).
 * - Aceita várias máscaras separadas por `||` (ex.: `(00) 0000-0000||(00) 00000-0000`); usa a menor que comporta o valor.
 * - Sem máscara, funciona como um input comum.
 * - Valor incompleto gera o erro `mask` (`{requiredMask, actualValue}`), igual ao ngx-mask.
 */
@Directive({
  selector: 'input[alguresMask]',
  standalone: true,
  host: {
    '(input)': 'onInput($event)',
    '(blur)': 'onTouched()',
  },
  providers: [
    {provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AlguresMaskDirective), multi: true},
    {provide: NG_VALIDATORS, useExisting: forwardRef(() => AlguresMaskDirective), multi: true},
  ],
})
export class AlguresMaskDirective implements ControlValueAccessor, Validator, OnChanges {
  readonly alguresMask = input<string | null | undefined>(null);

  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private lastRaw = '';
  private lastModel: any = null;
  private onChange: (value: any) => void = () => {};
  onTouched: () => void = () => {};
  private onValidatorChange: () => void = () => {};

  ngOnChanges(): void {
    if (this.hasMask()) {
      const masked = this.format(this.toText(this.lastModel));
      this.lastRaw = masked.raw;
      this.setView(masked.display);
    }
    this.onValidatorChange();
  }

  writeValue(value: any): void {
    this.lastModel = value;
    if (!this.hasMask()) {
      this.setView(this.toText(value));
      return;
    }
    const masked = this.format(this.toText(value));
    this.lastRaw = masked.raw;
    this.setView(masked.display);
  }

  registerOnChange(fn: (value: any) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.renderer.setProperty(this.el.nativeElement, 'disabled', isDisabled);
  }

  validate(control: AbstractControl): ValidationErrors | null {
    if (!this.hasMask()) return null;
    const raw = this.toText(control.value);
    if (!raw) return null;
    const masks = this.masks();
    const fits = masks.some((mask) => {
      const masked = this.applyMask(raw, mask);
      return masked.raw.length >= this.requiredLength(mask) && masked.raw.length <= this.capacity(mask);
    });
    if (fits) return null;
    return {mask: {requiredMask: this.alguresMask(), actualValue: this.format(raw).display}};
  }

  onInput(event: Event): void {
    const el = this.el.nativeElement;
    const typed = el.value;

    if (!this.hasMask()) {
      this.lastModel = typed;
      this.onChange(typed);
      return;
    }

    const caret = el.selectionStart ?? typed.length;
    let tokensBeforeCaret = this.countRawChars(typed.slice(0, caret));
    let masked = this.format(typed);

    // Apagar um caractere fixo (ex.: o "." do CPF) apaga o dígito anterior a ele.
    const inputType = (event as InputEvent).inputType;
    if (inputType === 'deleteContentBackward' && masked.raw === this.lastRaw && tokensBeforeCaret > 0) {
      const raw = masked.raw.slice(0, tokensBeforeCaret - 1) + masked.raw.slice(tokensBeforeCaret);
      masked = this.format(raw);
      tokensBeforeCaret -= 1;
    }

    this.lastRaw = masked.raw;
    this.lastModel = masked.raw;
    this.setView(masked.display);
    this.setCaret(masked.display, tokensBeforeCaret, inputType?.startsWith('delete') ?? false);
    this.onChange(masked.raw);
  }

  private hasMask(): boolean {
    return (this.alguresMask() ?? '').trim().length > 0;
  }

  private masks(): string[] {
    return (this.alguresMask() ?? '')
      .split('||')
      .map((m) => m.trim())
      .filter(Boolean)
      .sort((a, b) => this.capacity(a) - this.capacity(b));
  }

  private format(value: string): Masked {
    const masks = this.masks();
    if (!masks.length) return {display: value, raw: value};
    if (masks.length === 1) return this.applyMask(value, masks[0]);

    const longest = this.applyMask(value, masks[masks.length - 1]);
    for (const mask of masks) {
      const masked = this.applyMask(value, mask);
      if (masked.raw.length >= longest.raw.length) return masked;
    }
    return longest;
  }

  private applyMask(value: string, mask: string): Masked {
    let display = '';
    let raw = '';
    let pendingLiterals = '';
    let i = 0;

    for (let m = 0; m < mask.length && i < value.length; m++) {
      const token = TOKENS[mask[m]];
      if (!token) {
        if (value[i] === mask[m]) i++;
        pendingLiterals += mask[m];
        continue;
      }
      while (i < value.length && !token.pattern.test(value[i])) i++;
      if (i >= value.length) break;
      const char = token.transform ? token.transform(value[i]) : value[i];
      display += pendingLiterals + char;
      pendingLiterals = '';
      raw += char;
      i++;
    }

    return {display, raw};
  }

  private capacity(mask: string): number {
    return [...mask].filter((c) => !!TOKENS[c]).length;
  }

  private requiredLength(mask: string): number {
    return [...mask].filter((c) => !!TOKENS[c] && !TOKENS[c].optional).length;
  }

  private countRawChars(text: string): number {
    return this.format(text).raw.length;
  }

  private setCaret(display: string, tokensBefore: number, deleting: boolean): void {
    const el = this.el.nativeElement;
    if (typeof document === 'undefined' || document.activeElement !== el) return;

    let pos = 0;
    let seen = 0;
    while (pos < display.length && seen < tokensBefore) {
      if (this.isTokenChar(display, pos)) seen++;
      pos++;
    }
    if (!deleting) {
      while (pos < display.length && !this.isTokenChar(display, pos)) pos++;
    }
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      // alguns tipos de input (ex.: email) não aceitam seleção
    }
  }

  private isTokenChar(display: string, index: number): boolean {
    for (const mask of this.masks()) {
      const masked = this.applyMask(display, mask);
      if (masked.display === display) {
        const token = TOKENS[mask[index]];
        return !!token;
      }
    }
    return /[a-zA-Z0-9]/.test(display[index]);
  }

  private setView(text: string): void {
    this.renderer.setProperty(this.el.nativeElement, 'value', text);
  }

  private toText(value: any): string {
    return value === null || value === undefined ? '' : String(value);
  }
}
