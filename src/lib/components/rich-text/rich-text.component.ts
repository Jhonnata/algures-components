import {
  booleanAttribute, ChangeDetectionStrategy, Component, computed, effect, ElementRef, forwardRef, input, linkedSignal, output, signal, viewChild,
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {stripActiveContent} from './rich-text.sanitize';

export interface RichTextTool {
  cmd: string;
  arg?: string;
  title: string;
  html: string;
}

const TOOLS: RichTextTool[] = [
  {cmd: 'bold', title: 'Negrito', html: '<b>N</b>'},
  {cmd: 'italic', title: 'Itálico', html: '<i>I</i>'},
  {cmd: 'underline', title: 'Sublinhado', html: '<u>S</u>'},
  {cmd: 'insertUnorderedList', title: 'Lista com marcadores', html: '•&#8239;≡'},
  {cmd: 'insertOrderedList', title: 'Lista numerada', html: '1.&#8239;≡'},
  {cmd: 'formatBlock', arg: 'h4', title: 'Título', html: 'T'},
  {cmd: 'formatBlock', arg: 'p', title: 'Parágrafo', html: '¶'},
  {cmd: 'createLink', title: 'Link', html: '🔗'},
  {cmd: 'removeFormat', title: 'Limpar formatação', html: '✕'},
];

/**
 * Editor de texto pequeno (negrito, itálico, sublinhado, listas, título, link), no lugar do `textarea` de mensagens e
 * descrições. Entrega HTML simples (vazio vira texto vazio). Funciona com `[value]`/`(valueChange)` ou `ngModel`.
 * O endereço do link é pedido no próprio editor, sem diálogo do navegador.
 */
@Component({
  selector: 'alg-rich-text',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rich-text.component.html',
  styleUrl: './rich-text.component.css',
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => RichTextComponent), multi: true}],
})
export class RichTextComponent implements ControlValueAccessor {
  readonly value = input<string | null>('');
  /** Nome do campo para leitores de tela. */
  readonly label = input('Texto');
  readonly placeholder = input('Escreva aqui…');
  readonly disabled = input(false, {transform: booleanAttribute});
  readonly valueChange = output<string>();

  readonly tools = TOOLS;
  readonly linking = signal(false);

  private readonly current = linkedSignal(() => this.value() ?? '');
  private readonly formDisabled = signal(false);
  readonly isDisabled = computed(() => this.disabled() || this.formDisabled());

  private readonly area = viewChild.required<ElementRef<HTMLDivElement>>('area');
  private readonly address = viewChild<ElementRef<HTMLInputElement>>('address');
  /** Trecho selecionado antes de o campo do link tirar o foco do editor. */
  private selected: Range | null = null;

  private onChange: (value: string) => void = () => {};
  protected onTouched: () => void = () => {};

  constructor() {
    effect(() => {
      const next = this.current();
      const element = this.area().nativeElement;
      if (this.normalize(element.innerHTML) !== next) element.innerHTML = stripActiveContent(next);
    });
    effect(() => this.address()?.nativeElement.focus());
  }

  apply(tool: RichTextTool): void {
    const element = this.area().nativeElement;
    element.focus();
    if (tool.cmd === 'createLink') {
      const selection = window.getSelection();
      this.selected = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
      this.linking.set(true);
      return;
    }
    document.execCommand(tool.cmd, false, tool.arg);
    this.changed();
  }

  insertLink(event: Event, address: string): void {
    event.preventDefault();
    const url = address.trim();
    this.closeLink();
    if (!url || /^(javascript|vbscript|data):/i.test(url)) return;
    document.execCommand('createLink', false, url);
    this.changed();
  }

  /** Fecha o campo do link e devolve o foco e a seleção ao editor. */
  closeLink(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.linking.set(false);
    this.area().nativeElement.focus();
    if (!this.selected) return;
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(this.selected);
  }

  changed(): void {
    const html = this.normalize(this.area().nativeElement.innerHTML);
    this.current.set(html);
    this.valueChange.emit(html);
    this.onChange(html);
  }

  writeValue(value: string | null): void {
    this.current.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
  }

  /** Editor vazio deixa `<br>` ou `<p><br></p>` para trás: isso é texto vazio. */
  private normalize(html: string): string {
    const compact = html.replace(/<p><br><\/p>|<br>|&nbsp;/g, '').trim();
    return compact === '' ? '' : html;
  }
}
