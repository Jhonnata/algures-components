import {
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  Input,
  numberAttribute,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
  forwardRef, Injector, ChangeDetectorRef, AfterViewInit
} from '@angular/core';
import {
  AbstractControl,
  ControlValueAccessor,
  FormControl,
  NgControl,
  ReactiveFormsModule,
  Validators,
  NG_VALUE_ACCESSOR
} from "@angular/forms";
import {Subject, Subscription} from "rxjs";
import {BooleanInput, coerceBooleanProperty} from "@angular/cdk/coercion";
import {FocusMonitor} from "@angular/cdk/a11y";
import {NgTemplateOutlet} from '@angular/common';
import {AlguresCurrencyMaskDirective} from '../shared/algures-currency-mask.directive';
import {AlguresMaskDirective} from '../shared/algures-mask.directive';
import {SafeHtmlPipe} from '../shared/safe-html.pipe';
import {ValidationErrorResolver} from '../shared/validation-error-resolver';
import {FORM_CONTROLS_DEFAULTS, resolveShowValidBorder} from '../form-controls.config';

export type PositionIcon = 'right' | 'left' | undefined;
export type InputType = "text" | "comment" | "status" | "currency" | "person" | "default";
export type InputMode = 'default' | 'floating' | 'floating-label';
export type InputSize = 'sm' | 'md' | 'lg' | 'small' | 'large';
export interface MaskViewRegexRule {
  pattern: string;
  replacement?: string;
  flags?: string;
}

@Component({
  selector: 'alg-input',
  styleUrls: ['./input.component.scss'],
  templateUrl: './input.component.html',
  host: {
    '[id]': 'id',
  },
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlguresCurrencyMaskDirective,
    NgTemplateOutlet,
    AlguresMaskDirective,
    SafeHtmlPipe,
  ],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => InputComponent),
      multi: true,
    },
  ],
})
export class InputComponent implements ControlValueAccessor, OnInit, AfterViewInit, OnDestroy {

  id = `algures-${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
  inputId = `${this.id}-control`;

  private cdr = inject(ChangeDetectorRef);

  private injector = inject(Injector);
  private errorResolver: ValidationErrorResolver = inject(ValidationErrorResolver);

  protected isFocused = signal(false);
  protected hasValue = signal(false);
  protected isTouched = signal(false);
  protected ngControlReady = signal(false);
  protected validationTick = signal(0);

  touched = false;
  focused = false;
  stateChanges = new Subject<void>();

  // O NgControl que vem do formulário pai (ex: formControlName="nome")
  // protected ngControl: NgControl | null = inject(NgControl, { self: true, optional: true });
  protected ngControl: NgControl | null = null;
  // Controle interno para fazer a ponte com o template
  control = new FormControl();

  // Inputs via Signals
  icon = input();
  iconRight = input<string | null>(null, {alias: 'icon-right'});
  iconLeft = input<string | null>(null, {alias: 'icon-left'});
  /**
   * Pode utilizar da seguinte forma:
   * [errorMap]="{
   *      required: 'Informe o número do cartão',
   *      cardLength: 'Cartão inválido'
   *   }"
   * [errorMap]="{
   *     minlength: (f,e)=> f + ' precisa ter ' + e.requiredLength + ' caracteres'
   *   }"
   * */
  errorMap = input<Record<string, string | ((field: string, error: any) => string)>>({});
  class = input('');
  mask = input<string | null>(null, {alias: 'mask'});
  maskView = input<string | null>(null, {alias: 'mask-view'});
  maskViewRegex = input<string | MaskViewRegexRule | MaskViewRegexRule[] | null>(null, {alias: 'mask-view-regex'});
  maskViewRegexReplace = input<string>('***', {alias: 'mask-view-regex-replace'});
  maskViewRegexFlags = input<string>('g', {alias: 'mask-view-regex-flags'});
  name = input<string | null>(null);
  autocomplete = input<string | null>(null, {alias: 'autocomplete'});
  inputMode = input<string | null>(null, {alias: 'input-mode'});
  label = input<string>('');
  type = input('text');
  inputType = input<InputType>('text', {alias: 'input-type'});
  mode = input<InputMode>('default');
  size = input<InputSize>('md');
  rows = input(5, {transform: numberAttribute});
  helpText = input<string | null>(null, {alias: 'help-text'});
  private readonly fcDefaults = inject(FORM_CONTROLS_DEFAULTS);
  /** `no-valid-border` (ou `no-valid-border="true"`): o campo válido não fica verde. */
  noValidBorder = input<boolean | undefined, unknown>(undefined, {alias: 'no-valid-border', transform: booleanAttribute});
  /** Nome antigo (inverso de `no-valid-border`); mantido por compatibilidade. */
  showSuccessIconInput = input<boolean | undefined, unknown>(undefined, {alias: 'show-success-icon', transform: booleanAttribute});
  readonly showSuccessIcon = computed(() =>
    resolveShowValidBorder(this.noValidBorder(), this.showSuccessIconInput(), this.fcDefaults));
  showErrorIcon = input(this.fcDefaults.showErrorIcon, {alias: 'show-error-icon', transform: booleanAttribute});
  /** Exibe um loader enquanto uma validação assíncrona (status PENDING) está em curso. */
  showLoading = input(true, {alias: 'show-loading', transform: booleanAttribute});
  validMessage = input<string | null>(null, {alias: 'valid-message'});
  errorMessage = input('', {alias: 'error-message'});
  autoError = input(false, {alias: 'auto-error', transform: booleanAttribute});
  autoErrorLabel = input<string | null>(null, {alias: 'auto-error-label'});
  submitted = input(false, {transform: booleanAttribute});
  forceErrorState = input(false, {alias: 'force-error-state', transform: booleanAttribute});
  positionIcon = input<PositionIcon>('right', {alias: 'position-icon'});
  error = input(false, {transform: booleanAttribute});
  formField = input(false, {transform: booleanAttribute, alias: 'form-field'});
  inputGroup = input(false, {transform: booleanAttribute, alias: 'input-group'});
  uppercase = input(false, { transform: booleanAttribute });
  prependText = input<string | null>(null, {alias: 'prepend-text'});
  appendText = input<string | null>(null, {alias: 'append-text'});
  prependIcon = input<string | null>(null, {alias: 'prepend-icon'});
  appendIcon = input<string | null>(null, {alias: 'append-icon'});
  inputGroupClass = input<string>('', {alias: 'input-group-class'});
  ariaLabel = input<string | null>(null, {alias: 'aria-label'});
  readonlyField = input(false, {transform: booleanAttribute, alias: 'readonly'});
  placeholder = input<string | null | undefined>(undefined);
  currencyPlaceholder = input<string>('0.00', {alias: 'currency-placeholder'});

  private _required: boolean = false;
  private _disabled: boolean = false;
  private valueSub?: Subscription;
  private statusSub?: Subscription;
  private controlEventsSub?: Subscription;
  private readonly maskPatternTokens = new Set(['0', '9', 'A', 'S', 'U', 'L']);
  private readonly viewPatternTokens = new Set(['0', '9', 'A', 'S', 'U', 'L', '*']);

  @ViewChild('input') inputElement?: ElementRef<HTMLInputElement | HTMLTextAreaElement>;

  constructor(
    private _elementRef: ElementRef<HTMLElement>,
    private _focusMonitor: FocusMonitor
  ) {
    this.updateValidators();

    // Sincroniza mudanças do controle interno
    this.valueSub = this.control.valueChanges.subscribe(value => {

      let newValue = value;

      if (this.uppercase() && typeof value === 'string') {
        newValue = value.toUpperCase();

        if (newValue !== value) {
          this.control.setValue(newValue, { emitEvent: false });
        }
      }

      this.hasValue.set(this.isTruthyValue(newValue));
      this.onChange(newValue);
      this.getControl()?.markAsDirty();
      this.validationTick.update(v => v + 1);
      this.scheduleMaskViewSync();
    });
  }

  ngOnInit(): void {
    // Injeta o controle do pai para validação automática
    this.ngControl = this.injector.get(NgControl, null, {self: true, optional: true});
    if (this.ngControl && this.ngControl.valueAccessor !== this) {
      this.ngControl.valueAccessor = this;
    }
    this.ngControlReady.set(true);
  }
  ngAfterViewInit(): void {
    const parentControl = this.ngControl?.control;
    if (parentControl) {
      if (!this.statusSub) {
        this.statusSub = parentControl.statusChanges.subscribe(() => this.refreshValidationState());
      }

      const events = (parentControl as AbstractControl & {
        events?: { subscribe: (callback: () => void) => Subscription };
      }).events;

      if (events && !this.controlEventsSub) {
        this.controlEventsSub = events.subscribe(() => this.refreshValidationState());
      }
    }
    this.scheduleMaskViewSync(true);
  }

  // CVA Implementation
  onChange = (_: any) => {
  };
  onTouched = () => {
  };

  @Input()
  get required(): boolean {
    return this._required;
  }

  set required(value: BooleanInput) {
    this._required = coerceBooleanProperty(value);
    this.updateValidators();
    this.stateChanges.next();
  }

  @Input()
  get disabled(): boolean {
    return this._disabled;
  }

  set disabled(value: BooleanInput) {
    this._disabled = coerceBooleanProperty(value);
    this._disabled ? this.control.disable({emitEvent: false}) : this.control.enable({emitEvent: false});
    this.stateChanges.next();
  }

  @Input()
  get value(): any {
    return this.control.value;
  }

  set value(value: any) {
    this.control.setValue(value ?? null, {emitEvent: false});
    this.hasValue.set(this.isTruthyValue(value));
    this.stateChanges.next();
    this.scheduleMaskViewSync(true);
  }

  // Computed Signals
  readonly hasLabel = computed(() => (this.label() ?? '').trim().length > 0);

  readonly placeholderText = computed(() => {
    const raw = this.placeholder();
    return raw == null ? 'Informe um valor' : String(raw);
  });

  readonly hasPlaceholder = computed(() => {
    const raw = this.placeholder();
    return raw != null && String(raw).trim().length > 0;
  });

  readonly showFloatingPlaceholder = computed(() => {
    if (this.mode() !== 'floating') return false;
    return this.hasPlaceholder() && !this.hasValue();
  });

  readonly effectiveMode = computed<InputMode>(() => this.mode());

  readonly wrapperClass = computed(() => {
    const extra = (this.class() ?? '').trim();
    const classes = ['algures-input-wrapper'];

    if (this.iconRight()) classes.push('has-icon-right');
    if (this.iconLeft()) classes.push('has-icon-left');

    if (this.formField()) classes.push('form-group');
    if (extra) classes.push(extra);

    return classes.join(' ');
  });

  readonly floatingWrapperClass = computed(() => {
    const mode = this.effectiveMode();
    if (mode === 'floating-label') {
      const classes = ['fc-form-floating'];
      if (this.hasPlaceholder()) {
        classes.push('algures-floating-placeholder');
      }
      return classes.join(' ');
    }
    if (mode === 'floating') return 'fc-form-floating algures-floating-label';
    return 'fc-form-floating';
  });

  readonly sizeClass = computed(() => {
    const size = this.size();
    if (size === 'sm' || size === 'small') return 'fc-form-control-sm';
    if (size === 'lg' || size === 'large') return 'fc-form-control-lg';
    return '';
  });

  readonly isInvalid = computed(() => {
    this.validationTick(); // dependência para reatividade
    if (this.error()) return true;

    const control = this.getControl();

    const internal = this.getInternalControl();

    // Verifica validade
    const isInvalid = control ? control.invalid : !!internal?.invalid;
    if (!isInvalid) return false;

    // Verifica interação
    const touched = (control?.touched ?? false) || (internal?.touched ?? false) || this.touched;
    const dirty = (control?.dirty ?? false) || (internal?.dirty ?? false);

    return this.shouldShowValidationState(touched, dirty);
  });

  readonly isValid = computed(() => {
    this.validationTick();
    const control = this.getControl();
    const internal = this.getInternalControl();

    const isValid = control ? control.valid : !!internal?.valid;
    if (!isValid) return false;

    const touched = (control?.touched ?? false) || (internal?.touched ?? false) || this.touched;
    const dirty = (control?.dirty ?? false) || (internal?.dirty ?? false);

    return this.shouldShowValidationState(touched, dirty);
  });

  /**
   * `true` enquanto o controle está em validação assíncrona (status PENDING),
   * usado para exibir o loader — similar ao carregamento do `alg-select-box`.
   */
  readonly isPending = computed(() => {
    this.validationTick();
    const control = this.getControl();
    const internal = this.getInternalControl();
    return (control?.pending ?? false) || (internal?.pending ?? false);
  });

  /** Exibe o loader quando habilitado e há validação assíncrona em curso. */
  readonly showValidationLoader = computed(() => this.showLoading() && this.isPending());

  readonly inputGroupClassComputed = computed(() => {
    const classes = ['fc-input-group'];
    const size = this.size();
    if (size === 'sm' || size === 'small') classes.push('fc-input-group-sm');
    if (size === 'lg' || size === 'large') classes.push('fc-input-group-lg');
    if (this.isInvalid() || this.isValid()) classes.push('has-validation');

    const extra = (this.inputGroupClass() ?? '').trim();
    if (extra) classes.push(extra);
    return classes.join(' ');
  });

  readonly addonLeftIcon = computed(() => {
    const explicit = this.prependIcon();
    return explicit ? explicit : (this.positionIcon() === 'left' ? this.icon() : null);
  });

  readonly addonRightIcon = computed(() => {
    const explicit = this.appendIcon();
    return explicit ? explicit : (this.positionIcon() === 'right' ? this.icon() : null);
  });

  readonly hasInputGroup = computed(() => {
    return (
      this.inputGroup() ||
      !!this.prependText() ||
      !!this.appendText() ||
      !!this.addonLeftIcon() ||
      !!this.addonRightIcon()
    );
  });

  readonly showErrorFeedback = computed(() => {
    return this.isInvalid() && (!!this.errorMessage() || this.error() || !!this.autoErrorMessage());
  });

  readonly autoErrorMessage = computed(() => {
    this.validationTick();
    if (!this.autoError()) return '';
    const control = this.getControl();
    if (!control || !control.errors) return '';
    const label = this.autoErrorLabel()
      ?? (this.hasLabel() ? this.label() : 'Campo');

    const custom = this.resolveCustomError(label, control.errors);
    if (custom) return custom;
    return this.errorResolver.resolve(label, control.errors);
  });

  private resolveCustomError(field: string, errors: any): string | null {
    if (!errors) return null;
    const map = this.errorMap();
    for (const key of Object.keys(errors)) {
      const custom = map?.[key];
      if (!custom) continue;
      const value = errors[key];
      if (typeof custom === 'function')
        return custom(field, value);
      return custom;
    }
    return null;
  }

// Atualização da classe do controle
  readonly controlClass = computed(() => {
    const classes = ['fc-form-control', this.sizeClass()];
    if (this.inputType() === 'comment') classes.push('algures-textarea');

    // Só aplica a classe de erro se o estado for inválido E o ícone estiver habilitado
    if (this.isInvalid() && this.showErrorIcon()) {
      classes.push('is-invalid');
    }

    // Só aplica a classe de sucesso se o estado for válido E o ícone estiver habilitado
    if (this.isValid() && this.showSuccessIcon()) {
      classes.push('is-valid');
    }

    // Reserva espaço à direita para o loader enquanto valida (async/PENDING).
    if (this.showValidationLoader()) {
      classes.push('algures-validating');
    }

    return classes.filter(Boolean).join(' ');
  });

  readonly controlPlaceholder = computed(() => {
    const mode = this.effectiveMode();
    if (mode === 'floating') {
      return this.hasPlaceholder() ? this.placeholderText() : (this.hasLabel() ? this.label() : 'Informe um valor');
    }
    if (mode === 'floating-label') {
      return this.hasPlaceholder() ? this.placeholderText() : (this.hasLabel() ? this.label() : ' ');
    }
    if (this.hasPlaceholder()) return this.placeholderText();
    if (this.inputType() === 'currency') return this.currencyPlaceholder();
    return null;
  });

  readonly ariaLabelText = computed(() => {
    if (this.ariaLabel()) return this.ariaLabel();
    if (this.hasLabel()) return this.label();
    if (this.hasPlaceholder()) return this.placeholderText();
    return null;
  });

  onFocusIn(event: FocusEvent) {
    if (!this.focused) {
      this.focused = true;
      this.stateChanges.next();
    }
    this.restoreDefaultMaskedView();
  }

  onFocusOut(event: FocusEvent) {
    if (!this._elementRef.nativeElement.contains(event.relatedTarget as Element)) {
      this.touched = true;
      this.focused = false;
      this.onTouched();
      this.getControl()?.markAsTouched();
      this.getInternalControl()?.markAsTouched();
      this.refreshValidationState();
      this.stateChanges.next();
      this.syncMaskViewValue();
    }
  }

  onContainerClick() {
    const textInput = this.getTextInputElement();
    if (!this.disabled && !this.readonlyField() && textInput) {
      this._focusMonitor.focusVia(textInput, 'program');
    }
  }

  // CVA Registration
  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this._disabled = isDisabled;
    isDisabled ? this.control.disable({emitEvent: false}) : this.control.enable({emitEvent: false});
    this.stateChanges.next();
  }

  writeValue(value: any): void {
    this.control.setValue(value ?? null, {emitEvent: false});
    this.hasValue.set(this.isTruthyValue(value));
    this.validationTick.update((v) => v + 1);
    this.scheduleMaskViewSync(true);
  }

  ngOnDestroy(): void {
    this.stateChanges.complete();
    this.valueSub?.unsubscribe();
    this.statusSub?.unsubscribe();
    this.controlEventsSub?.unsubscribe();
    this._focusMonitor.stopMonitoring(this._elementRef);
  }

  private refreshValidationState(): void {
    this.validationTick.update((v) => v + 1);
    this.cdr.markForCheck();
  }

  private shouldShowValidationState(touched: boolean, dirty: boolean): boolean {
    return touched || dirty || this.submitted() || this.forceErrorState();
  }

  private isTruthyValue(value: any): boolean {
    if (Array.isArray(value)) return value.length > 0;
    return value !== null && value !== undefined && value !== '';
  }

  private scheduleMaskViewSync(deferToNextTick = false): void {
    Promise.resolve().then(() => this.syncMaskViewValue());
    if (deferToNextTick) {
      setTimeout(() => this.syncMaskViewValue(), 0);
    }
  }

  private syncMaskViewValue(): void {
    const input = this.getTextInputElement();
    if (!input || !this.shouldApplyMaskView()) return;
    if (this.focused) return;

    const sourceValue = this.getStringValue(this.control.value);
    if (!sourceValue) {
      input.value = '';
      return;
    }

    const rawValue = this.getRawValueForMasking();

    const viewPattern = this.maskView();
    let displayValue = viewPattern
      ? this.applyPattern(rawValue, viewPattern)
      : (this.mask() ? this.applyPattern(rawValue, this.mask()!) : sourceValue);

    if (this.hasRegexViewMask()) {
      displayValue = this.applyRegexMask(displayValue);
    }

    input.value = displayValue;
  }

  private restoreDefaultMaskedView(): void {
    if (!this.shouldApplyMaskView()) return;
    this.control.setValue(this.control.value, {emitEvent: false});
  }

  private shouldApplyMaskView(): boolean {
    const hasPattern = (this.maskView() ?? '').trim().length > 0;
    const hasRegex = this.hasRegexViewMask();
    if (!hasPattern && !hasRegex) return false;
    if (this.inputType() === 'currency' || this.inputType() === 'comment') return false;
    if (this.type() === 'password') return false;
    return true;
  }

  private getTextInputElement(): HTMLInputElement | null {
    const native = this.inputElement?.nativeElement;
    if (!native || native.tagName.toLowerCase() !== 'input') return null;
    return native as HTMLInputElement;
  }

  private getRawValueForMasking(): string {
    const stringValue = this.getStringValue(this.control.value);
    const pattern = this.mask();

    if (!pattern) return stringValue;
    return this.stripMaskLiterals(stringValue, pattern);
  }

  private getStringValue(value: unknown): string {
    if (value === null || value === undefined) return '';
    return `${value}`;
  }

  private stripMaskLiterals(value: string, pattern: string): string {
    const literals = Array.from(
      new Set(pattern.split('').filter((char) => !this.maskPatternTokens.has(char)))
    );
    if (!literals.length) return value;

    const escaped = literals.map((char) => this.escapeRegExp(char)).join('');
    const regex = new RegExp(`[${escaped}]`, 'g');
    return value.replace(regex, '');
  }

  private applyPattern(value: string, pattern: string): string {
    const raw = `${value ?? ''}`;
    if (!raw || !pattern) return raw;

    let index = 0;
    let output = '';

    for (const token of pattern) {
      if (this.viewPatternTokens.has(token)) {
        if (index >= raw.length) break;
        output += token === '*' ? '*' : raw[index];
        index += 1;
        continue;
      }

      if (index === 0) continue;
      if (index >= raw.length) break;
      output += token;
    }

    if (!output && raw.length > 0) {
      return raw;
    }

    return output;
  }

  private escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private hasRegexViewMask(): boolean {
    const config = this.maskViewRegex();
    if (!config) return false;

    if (typeof config === 'string') {
      return config.trim().length > 0;
    }

    if (Array.isArray(config)) {
      return config.some((item) => !!item?.pattern?.trim());
    }

    return !!config.pattern?.trim();
  }

  private applyRegexMask(value: string): string {
    const rules = this.resolveRegexRules();
    if (!rules.length) return value;

    return rules.reduce((acc, rule) => {
      try {
        const regex = new RegExp(rule.pattern, rule.flags ?? this.maskViewRegexFlags() ?? 'g');
        const replacement = rule.replacement ?? this.maskViewRegexReplace();
        return acc.replace(regex, replacement);
      } catch {
        return acc;
      }
    }, value);
  }

  private resolveRegexRules(): MaskViewRegexRule[] {
    const config = this.maskViewRegex();
    if (!config) return [];

    if (typeof config === 'string') {
      const pattern = config.trim();
      if (!pattern) return [];
      return [{
        pattern,
        replacement: this.maskViewRegexReplace(),
        flags: this.maskViewRegexFlags(),
      }];
    }

    if (Array.isArray(config)) {
      return config
        .filter((rule) => !!rule?.pattern?.trim())
        .map((rule) => ({
          pattern: rule.pattern.trim(),
          replacement: rule.replacement ?? this.maskViewRegexReplace(),
          flags: rule.flags ?? this.maskViewRegexFlags(),
        }));
    }

    if (!config.pattern?.trim()) return [];
    return [{
      pattern: config.pattern.trim(),
      replacement: config.replacement ?? this.maskViewRegexReplace(),
      flags: config.flags ?? this.maskViewRegexFlags(),
    }];
  }

  private getControl(): AbstractControl | null {
    this.ngControlReady();
    return this.ngControl?.control ?? this.control ?? null;
  }

  private getInternalControl(): AbstractControl | null {
    return this.control ?? null;
  }

  private updateValidators(): void {
    const validators = this.required ? [Validators.required] : [];
    this.control.setValidators(validators);
    this.control.updateValueAndValidity({emitEvent: false});
  }
}

