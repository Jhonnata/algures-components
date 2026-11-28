import {isPlatformBrowser, NgTemplateOutlet} from '@angular/common';
import {HttpClient, HttpHeaders, HttpParams} from '@angular/common/http';
import {
  AfterViewInit,
  booleanAttribute,
  Component,
  contentChild,
  ElementRef,
  effect,
  forwardRef,
  TemplateRef,
  Injector,
  inject,
  input,
  model,
  OnInit,
  OnDestroy,
  output,
  PLATFORM_ID,
  signal,
  computed,
  untracked,
  viewChild,
  numberAttribute, Input,
} from '@angular/core';
import {CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition, Overlay} from '@angular/cdk/overlay';
import {AbstractControl, ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl} from '@angular/forms';
import {finalize, take} from 'rxjs/operators';
import {Subject, Subscription, of} from 'rxjs';
import {debounceTime, distinctUntilChanged, filter as rxFilter, switchMap, catchError} from 'rxjs/operators';
import {ValidationErrorResolver} from '../shared/validation-error-resolver';
import {FORM_CONTROLS_API_BASE, FORM_CONTROLS_DEFAULTS, resolveShowValidBorder} from '../form-controls.config';

type SelectSize = 'sm' | 'md' | 'lg' | 'small' | 'large';
type SelectAppearance = 'default' | 'floating' | 'floating-label' | 'search';
type Opt = { id: string; text: string; raw: any };
export type QuickFilter = { label: string; field: string; value: any };
type DropdownPosition = 'auto' | 'top' | 'bottom';
type PaginationMode = 'none' | 'infinite' | 'button';
export type SelectDisplayWith = (item: any) => string | null | undefined;

@Component({
  selector: 'alg-select-box-template',
  template: `
    <ng-content></ng-content>`,
  host: {'style': 'display:none;'},
})
export class SelectBoxTemplate {
  readonly template = contentChild(TemplateRef<any>);
}

@Component({
  selector: 'alg-select-box',
  host: {
    '[class.algures-floating-mode]': 'isFloatingLabel()',
    '[class.alg-select-box]': 'true',
    '[class.alg-select-box--sm]': 'normalizedSize() === "sm"',
    '[class.alg-select-box--lg]': 'normalizedSize() === "lg"',
    '[class.alg-select-box--search]': 'effectiveAppearance() === "search"',
    '[class.alg-select-box-invalid]': 'triggerInvalid()',
    '[class.alg-select-box-valid]': 'triggerValid()',
  },
  template: `
    <div class="alg-select-box-field">
        <ng-content select="alg-select-box-template"></ng-content>
        <!-- DEFAULT / FLOATING (custom dropdown) -->
        <ng-template #panelTemplate>
          <div
            #panel
            class="alg-select-box-panel"
            [class.alg-select-box-panel--overlay]="useOverlayDropdown()"
            [class.alg-select-box-panel--auto-width]="contentAutoWidth()"
            [class.alg-select-box-panel--top]="panelPosition() === 'top'"
            [style.width]="panelWidth()"
            [style.minWidth]="panelMinWidth()"
            [style.maxWidth]="panelMaxWidth()"
            (mousedown)="onPanelMouseDown($event)"
            role="listbox"
            [attr.aria-labelledby]="effectiveAppearance() === 'floating' ? uniqueId + '-label' : uniqueId"
          >
            @if (shouldFilterOptions() && effectiveAppearance() !== 'search') {
              <div class="alg-select-box-search">
                <input
                  #searchInput
                  type="text"
                  class="fc-form-control"
                  [placeholder]="searchPlaceholder()"
                  [value]="search()"
                  (input)="onSearchInput($event)"
                  (keydown)="onSearchKeydown($event)"
                  aria-label="Pesquisar opções"
                />
              </div>
            }

            @if (quickFilters().length > 0) {
              <div class="alg-select-box-quick-filters">
                @for (qf of quickFilters(); track qf.label) {
                  @let st = quickFilterState(qf);

                  <div class="fc-form-check alg-select-box-cb">
                    <input
                      type="checkbox"
                      class="fc-form-check-input alg-select-box-cb-input"
                      [id]="uniqueId + '-qf-' + toSafeId(qf.label)"
                      [checked]="st.checked"
                      [indeterminate]="st.indeterminate"
                      [disabled]="st.total === 0 || isDisabled()"
                      (change)="toggleQuickFilter(qf, $event)"
                    />
                    <label
                      class="fc-form-check-label alg-select-box-cb-label"
                      [class.is-indeterminate]="st.indeterminate"
                      [for]="uniqueId + '-qf-' + toSafeId(qf.label)"
                    >
                      {{ qf.label }}
                    </label>
                  </div>
                }
              </div>
            }

            <div class="alg-select-box-options" (scroll)="onOptionsScroll($event)">
              @if (effectiveLoading() && filteredOptions().length === 0) {
                <div class="alg-select-box-loading">
                  <span class="fc-spinner-border fc-spinner-border-sm fc-me-2"></span>
                  Carregando...
                </div>
              } @else if (filteredOptions().length === 0) {
                <div class="alg-select-box-empty">
                  {{ emptyMessage() }}
                </div>
              } @else {
                @if (multiple()) {
                  @for (opt of filteredOptions(); track opt.id; let i = $index) {
                    <div class="alg-select-box-option-checkbox alg-select-box-cb" [class.focused]="focusedIndex() === i">
                      <input
                        type="checkbox"
                        class="fc-form-check-input alg-select-box-cb-input"
                        [id]="uniqueId + '-opt-' + toSafeId(opt.id)"
                        [checked]="isSelected(opt.id)"
                        (change)="toggleOption(opt)"
                      />
                      <label class="fc-form-check-label alg-select-box-cb-label" [for]="uniqueId + '-opt-' + toSafeId(opt.id)">
                        @if (optionTemplateRef(); as tpl) {
                          <ng-container [ngTemplateOutlet]="tpl"
                                        [ngTemplateOutletContext]="{$implicit: opt.raw, option: opt, text: opt.text}"></ng-container>
                        } @else {
                          {{ opt.text }}
                        }
                      </label>
                    </div>
                  }
                } @else {
                  @for (opt of filteredOptions(); track opt.id; let i = $index) {
                    <button
                      type="button"
                      class="alg-select-box-option"
                      [class.selected]="opt.id === selectedToken()"
                      [class.focused]="focusedIndex() === i"
                      (click)="selectOption(opt)"
                      role="option"
                      [attr.aria-selected]="opt.id === selectedToken()"
                    >
                      @if (optionTemplateRef(); as tpl) {
                        <ng-container [ngTemplateOutlet]="tpl"
                                      [ngTemplateOutletContext]="{$implicit: opt.raw, option: opt, text: opt.text}"></ng-container>
                      } @else {
                        {{ opt.text }}
                      }
                    </button>
                  }
                }

                @if (showLoadMoreButton()) {
                  <div style="display:flex;justify-content:center;padding-top:10px;">
                    <button
                      type="button"
                      class="fc-btn fc-btn-sm fc-btn-outline-primary"
                      [disabled]="isLoadingMore() || isLoading()"
                      (click)="onLoadMoreClick($event)"
                    >
                      @if (isLoadingMore()) {
                        <span class="fc-spinner-border fc-spinner-border-sm fc-me-2"></span>
                        Carregando...
                      } @else {
                        Carregar mais
                      }
                    </button>
                  </div>
                }

                @if (showLoadingMoreInline()) {
                  <div class="alg-select-box-loading">
                    <span class="fc-spinner-border fc-spinner-border-sm fc-me-2"></span>
                    Carregando mais...
                  </div>
                }
              }
            </div>
          </div>
        </ng-template>
        @if (isFloating()) {
          @if (effectiveAppearance() == 'floating') {
            <div class="form-floating-box" [class.alg-select-box-floating-placeholder]="hasPlaceholder()">
              <div class="alg-select-box-wrap">
                <button
                  #trigger
                  cdkOverlayOrigin
                  #overlayOrigin="cdkOverlayOrigin"
                  type="button"
                  [id]="uniqueId"
                  class="fc-form-select alg-select-box-trigger"
                  [disabled]="isDisabled()"
                  [class.disabled]="isDisabled()"
                  [class.is-invalid]="triggerInvalid()"
                  [class.is-valid]="triggerValid()"
                  [class.has-value]="hasValue()"
                  [class.is-focused]="open()"
                  [attr.aria-expanded]="open()"
                  [attr.aria-labelledby]="uniqueId + '-label'"
                  [attr.aria-invalid]="isInvalid()"
                  (click)="toggle()"
                  (keydown)="onTriggerKeydown($event)"
                  (focus)="onFocus()"
                  (blur)="onBlur()"
                >
              <span class="alg-select-box-text" [class.alg-select-box-placeholder]="showFloatingPlaceholder()" [attr.title]="getDisplayText() || null">
                {{ getDisplayText() }}
              </span>
                  @if (effectiveLoading()) {
                    <span class="alg-select-box-loading-trigger" aria-hidden="true">
                    <span class="fc-spinner-border fc-spinner-border-sm"></span>
                  </span>
                  }

                  @if (allowClear() && hasValue() && !isDisabled()) {
                    <span class="alg-select-box-clear" (click)="clearFromUi($event)" aria-label="Limpar seleção">×</span>
                  }

                  <span class="alg-select-box-caret" [class.open]="open()"></span>
                </button>

                @if (useOverlayDropdown()) {
                  <ng-template
                    cdkConnectedOverlay
                    [cdkConnectedOverlayOrigin]="overlayOrigin"
                    [cdkConnectedOverlayOpen]="open()"
                    [cdkConnectedOverlayPositions]="overlayPositions()"
                    [cdkConnectedOverlayScrollStrategy]="overlayScrollStrategy"
                    [cdkConnectedOverlayWidth]="overlayWidth()"
                    [cdkConnectedOverlayMinWidth]="overlayMinWidth()"
                    (overlayOutsideClick)="close()"
                    (detach)="close()"
                  >
                    <ng-container [ngTemplateOutlet]="panelTemplate"></ng-container>
                  </ng-template>
                } @else {
                  @if (open()) {
                    <ng-container [ngTemplateOutlet]="panelTemplate"></ng-container>
                  }
                }
              </div>

              <label [for]="uniqueId" [id]="uniqueId + '-label'" class="control-label">{{ label() }}</label>
            </div>
          } @else {
            <!-- MODE FLOATING-LABEL: usa estrutura padrão do Bootstrap 5 -->
            <div class="fc-form-floating">
              <button
                #trigger
                cdkOverlayOrigin
                #overlayOrigin="cdkOverlayOrigin"
                type="button"
                [id]="uniqueId"
                class="fc-form-select alg-select-box-trigger"
                [disabled]="isDisabled()"
                [class.disabled]="isDisabled()"
                [class.is-invalid]="triggerInvalid()"
                [class.is-valid]="triggerValid()"
                [class.has-value]="hasValue()"
                [class.is-focused]="open()"
                [attr.aria-expanded]="open()"
                [attr.aria-labelledby]="uniqueId + '-label'"
                [attr.aria-invalid]="isInvalid()"
                (click)="toggle()"
                (keydown)="onTriggerKeydown($event)"
                (focus)="onFocus()"
                (blur)="onBlur()"
              >
              <span class="alg-select-box-text" [class.alg-select-box-placeholder]="showFloatingPlaceholder()" [attr.title]="getDisplayText() || null">
                {{ getDisplayText() }}
              </span>
                @if (effectiveLoading()) {
                  <span class="alg-select-box-loading-trigger" aria-hidden="true">
                    <span class="fc-spinner-border fc-spinner-border-sm"></span>
                  </span>
                }
                @if (allowClear() && hasValue() && !isDisabled()) {
                  <span class="alg-select-box-clear" (click)="clearFromUi($event)" aria-label="Limpar seleção">×</span>
                }

                <span class="alg-select-box-caret" [class.open]="open()"></span>
              </button>

              @if (useOverlayDropdown()) {
                <ng-template
                  cdkConnectedOverlay
                  [cdkConnectedOverlayOrigin]="overlayOrigin"
                  [cdkConnectedOverlayOpen]="open()"
                  [cdkConnectedOverlayPositions]="overlayPositions()"
                  [cdkConnectedOverlayScrollStrategy]="overlayScrollStrategy"
                  [cdkConnectedOverlayWidth]="overlayWidth()"
                  [cdkConnectedOverlayMinWidth]="overlayMinWidth()"
                  (overlayOutsideClick)="close()"
                  (detach)="close()"
                >
                  <ng-container [ngTemplateOutlet]="panelTemplate"></ng-container>
                </ng-template>
              } @else {
                @if (open()) {
                  <ng-container [ngTemplateOutlet]="panelTemplate"></ng-container>
                }
              }

              <label [for]="uniqueId" [id]="uniqueId + '-label'" class="fc-form-label">
                {{ label() }}
              </label>

            </div>
          }
        } @else {
          <!-- DEFAULT MODE -->
          <div class="alg-select-box-wrap" cdkOverlayOrigin #overlayOrigin="cdkOverlayOrigin">
            <label>{{ label() }}</label>
            @if (effectiveAppearance() === 'search') {
              <input
                #trigger
                type="search"
                [id]="uniqueId"
                class="fc-form-control alg-select-box-trigger alg-select-box-search-trigger"
                [disabled]="isDisabled()"
                [class.disabled]="isDisabled()"
                [class.is-invalid]="triggerInvalid()"
                [class.is-valid]="triggerValid()"
                [attr.aria-expanded]="open()"
                [attr.aria-invalid]="isInvalid()"
                [placeholder]="placeholderText()"
                [value]="searchDisplayText()"
                (click)="openSearchDropdown()"
                (input)="onSearchAppearanceInput($event)"
                (keydown)="onSearchKeydown($event)"
                (focus)="onSearchAppearanceFocus()"
                (blur)="onBlur()"
              />
              @if (effectiveLoading()) {
                <span class="alg-select-box-loading-trigger alg-select-box-loading-trigger--search" aria-hidden="true">
                    <span class="fc-spinner-border fc-spinner-border-sm"></span>
                  </span>
              }
              @if (allowClear() && hasValue() && !isDisabled()) {
                <span class="alg-select-box-clear" (click)="clearFromUi($event)" aria-label="Limpar seleção">×</span>
              }

              <span class="alg-select-box-caret" [class.open]="open()"></span>
            } @else {
              <button
                #trigger
                type="button"
                [id]="uniqueId"
                class="fc-form-select alg-select-box-trigger"
                [disabled]="isDisabled()"
                [class.disabled]="isDisabled()"
                [class.is-invalid]="triggerInvalid()"
                [class.is-valid]="triggerValid()"
                [attr.aria-expanded]="open()"
                [attr.aria-invalid]="isInvalid()"
                (click)="toggle()"
                (keydown)="onTriggerKeydown($event)"
                (focus)="onFocus()"
                (blur)="onBlur()"
              >
              <span class="alg-select-box-text" [class.alg-select-box-placeholder]="!selectedText()" [attr.title]="getDisplayText() || null">
                {{ getDisplayText() }}
              </span>
                @if (effectiveLoading()) {
                  <span class="alg-select-box-loading-trigger" aria-hidden="true">
                      <span class="fc-spinner-border fc-spinner-border-sm"></span>
                    </span>
                }
                @if (allowClear() && hasValue() && !isDisabled()) {
                  <span class="alg-select-box-clear" (click)="clearFromUi($event)" aria-label="Limpar seleção">×</span>
                }

                <span class="alg-select-box-caret" [class.open]="open()"></span>
              </button>
            }

            @if (useOverlayDropdown()) {
              <ng-template
                cdkConnectedOverlay
                [cdkConnectedOverlayOrigin]="overlayOrigin"
                [cdkConnectedOverlayOpen]="open()"
                [cdkConnectedOverlayPositions]="overlayPositions()"
                [cdkConnectedOverlayScrollStrategy]="overlayScrollStrategy"
                [cdkConnectedOverlayWidth]="overlayWidth()"
                [cdkConnectedOverlayMinWidth]="overlayMinWidth()"
                (overlayOutsideClick)="close()"
                (detach)="close()"
              >
                <ng-container [ngTemplateOutlet]="panelTemplate"></ng-container>
              </ng-template>
            } @else {
              @if (open()) {
                <ng-container [ngTemplateOutlet]="panelTemplate"></ng-container>
              }
            }
          </div>
        }
      @if (showErrorFeedback()) {
        <div class="fc-invalid-feedback">{{ errorMessage() || autoErrorMessage() || 'Campo invalido.' }}</div>
      }
      @if (isValid() && validMessage()) {
        <div class="fc-valid-feedback">{{ validMessage() }}</div>
      }
      @if (helpText()) {
        <div class="fc-form-text">{{ helpText() }}</div>
      }
    </div>
  `,
  imports: [CdkOverlayOrigin, CdkConnectedOverlay, NgTemplateOutlet],
  styles: [
    `
      /* Base: substitui o Bootstrap 5.3 + o tema do smart-marketing (1rem = 14px).
         Vem antes das regras do componente, que têm prioridade nos empates. */
      /* fc-base:start */
        :host,
        .alg-select-box-panel {
          font-family: var(--fc-font-family, 'Inter', sans-serif);
          font-size: 14px;
          font-weight: 400;
          line-height: 1.5;
          color: #1A202C;
          text-align: start;
          letter-spacing: normal;
        }

        *, *::before, *::after {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        label {
          display: inline-block;
          font-weight: inherit;
        }

        input, button {
          margin: 0;
          font-family: inherit;
          font-size: inherit;
          line-height: inherit;
        }

        button {
          border-radius: 0;
          text-transform: none;
          -webkit-appearance: button;
        }

        button:not(:disabled) {
          cursor: pointer;
        }

        button:disabled {
          cursor: default;
        }

        button:focus:not(:focus-visible) {
          outline: 0;
        }

        [type='search'] {
          -webkit-appearance: textfield;
          outline-offset: -2px;
        }

        input::-webkit-search-decoration {
          -webkit-appearance: none;
        }

        .fc-form-label {
          display: inline-block;
          margin-bottom: 4px;
          font-size: 12px;
          font-weight: 600;
          color: #64748B;
        }

        .fc-form-text {
          margin-top: 4px;
          font-size: 11px;
          color: #94A3B8;
        }

        .fc-valid-feedback,
        .fc-invalid-feedback {
          display: block;
          width: 100%;
          margin-top: 3.5px;
          font-size: 11px;
        }

        .fc-valid-feedback {
          color: #059669;
        }

        .fc-invalid-feedback {
          color: #DC2626;
        }

        .fc-form-control {
          display: block;
          width: 100%;
          padding: 5.25px 10.5px;
          font-size: 14px;
          font-weight: 400;
          line-height: 1.5;
          color: #212529;
          appearance: none;
          background-color: #fff;
          background-clip: padding-box;
          border: 1px solid #dee2e6;
          border-radius: 5.25px;
          transition: border-color .15s ease-in-out, box-shadow .15s ease-in-out;
        }

        .fc-form-control::placeholder {
          color: rgba(33, 37, 41, .75);
          opacity: 1;
        }

        .fc-form-control:focus {
          color: #212529;
          background-color: #fff;
          border-color: #86b7fe;
          outline: 0;
          box-shadow: 0 0 0 3.5px rgba(13, 110, 253, .25);
        }

        .fc-form-control:disabled {
          background-color: #e9ecef;
          opacity: 1;
        }

        .fc-form-control.is-valid {
          border-color: #198754;
          padding-right: calc(1.5em + 10.5px);
          background-repeat: no-repeat;
          background-position: right calc(.375em + 2.625px) center;
          background-size: calc(.75em + 5.25px) calc(.75em + 5.25px);
        }

        .fc-form-control.is-invalid {
          border-color: #dc3545;
          padding-right: calc(1.5em + 10.5px);
          background-repeat: no-repeat;
          background-position: right calc(.375em + 2.625px) center;
          background-size: calc(.75em + 5.25px) calc(.75em + 5.25px);
        }

        .fc-form-select {
          display: block;
          width: 100%;
          padding: 5.25px 31.5px 5.25px 10.5px;
          font-size: 14px;
          font-weight: 400;
          line-height: 1.5;
          color: #212529;
          appearance: none;
          background-color: #fff;
          border: 1px solid #dee2e6;
          border-radius: 5.25px;
          transition: border-color .15s ease-in-out, box-shadow .15s ease-in-out;
        }

        .fc-form-select:focus {
          border-color: #86b7fe;
          outline: 0;
          box-shadow: 0 0 0 3.5px rgba(13, 110, 253, .25);
        }

        .fc-form-select:disabled {
          background-color: #e9ecef;
        }

        .fc-form-select.is-valid {
          border-color: #198754;
          padding-right: 57.75px;
        }

        .fc-form-select.is-invalid {
          border-color: #dc3545;
          padding-right: 57.75px;
        }

        .fc-form-select.is-valid:focus {
          border-color: #198754;
          box-shadow: 0 0 0 3.5px rgba(25, 135, 84, .25);
        }

        .fc-form-select.is-invalid:focus {
          border-color: #dc3545;
          box-shadow: 0 0 0 3.5px rgba(220, 53, 69, .25);
        }

        .fc-form-floating {
          position: relative;
        }

        .fc-form-floating > .fc-form-select {
          height: 51px;
          min-height: 51px;
          line-height: 1.25;
          padding-top: 22.75px;
          padding-bottom: 8.75px;
          padding-left: 10.5px;
        }

        .fc-form-floating > label {
          position: absolute;
          top: 0;
          left: 0;
          z-index: 2;
          max-width: 100%;
          height: 100%;
          padding: 14px 10.5px;
          overflow: hidden;
          color: rgba(33, 37, 41, .65);
          text-align: start;
          text-overflow: ellipsis;
          white-space: nowrap;
          pointer-events: none;
          border: 1px solid transparent;
          transform-origin: 0 0;
          transition: opacity .1s ease-in-out, transform .1s ease-in-out;
        }

        .fc-form-floating > .fc-form-select ~ label {
          transform: scale(.85) translateY(-7px) translateX(2.1px);
        }

        .fc-form-check {
          display: block;
          min-height: 21px;
          padding-left: 1.5em;
          margin-bottom: 1.75px;
        }

        .fc-form-check .fc-form-check-input {
          float: left;
          margin-left: -1.5em;
        }

        .fc-form-check-input {
          flex-shrink: 0;
          width: 1em;
          height: 1em;
          margin-top: .25em;
          vertical-align: top;
          appearance: none;
          background-color: #fff;
          background-repeat: no-repeat;
          background-position: center;
          background-size: contain;
          border: 1px solid #dee2e6;
          border-radius: .25em;
          print-color-adjust: exact;
        }

        .fc-form-check-input:checked,
        .fc-form-check-input:indeterminate {
          background-color: #0d6efd;
          border-color: #0d6efd;
        }

        .fc-form-check-input:checked {
          background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3e%3cpath fill='none' stroke='%23fff' stroke-linecap='round' stroke-linejoin='round' stroke-width='3' d='m6 10 3 3 6-6'/%3e%3c/svg%3e");
        }

        .fc-form-check-input:indeterminate {
          background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3e%3cpath fill='none' stroke='%23fff' stroke-linecap='round' stroke-linejoin='round' stroke-width='3' d='M6 10h8'/%3e%3c/svg%3e");
        }

        .fc-form-check-input:focus {
          border-color: #86b7fe;
          outline: 0;
          box-shadow: 0 0 0 3.5px rgba(13, 110, 253, .25);
        }

        .fc-form-check-input:disabled {
          pointer-events: none;
          filter: none;
          opacity: .5;
        }

        .fc-form-check-input:disabled ~ .fc-form-check-label {
          cursor: default;
          opacity: .5;
        }

        .fc-btn {
          display: inline-block;
          padding: 3.5px 7px;
          font-family: inherit;
          font-size: 12.25px;
          font-weight: 400;
          line-height: 1.5;
          text-align: center;
          vertical-align: middle;
          cursor: pointer;
          user-select: none;
          background-color: transparent;
          border: 1px solid #0d6efd;
          border-radius: 3.5px;
          color: #0d6efd;
          transition: color .15s ease-in-out, background-color .15s ease-in-out, border-color .15s ease-in-out, box-shadow .15s ease-in-out;
        }

        .fc-btn:hover:not(:disabled) {
          color: #fff;
          background-color: #0d6efd;
        }

        .fc-btn:disabled {
          pointer-events: none;
          opacity: .65;
        }

        .fc-spinner-border {
          display: inline-block;
          width: 14px;
          height: 14px;
          vertical-align: -.125em;
          border: 2px solid currentColor;
          border-right-color: transparent;
          border-radius: 50%;
          animation: fc-spin .75s linear infinite;
        }

        .fc-spinner-border-sm {
          width: 12.25px;
          height: 12.25px;
          border-width: 2px;
        }

        .fc-me-2 {
          margin-right: 7px;
        }

        /* Tema do dashboard (só o que de fato aparece no painel: no smart-marketing as
           regras de :hover e .is-focused do tema perdem para as do componente). */
        .alg-select-box-trigger {
          background: #F4F6FA;
          border: 1.5px solid #E5E9F0;
          border-radius: 7px;
          font-family: var(--fc-font-family, 'Inter', sans-serif);
        }

        .alg-select-box-panel {
          border: 1.5px solid #E5E9F0;
          border-radius: 9px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, .1);
        }
      /* fc-base:end */

      @keyframes fc-spin {
        to {
          transform: rotate(360deg);
        }
      }

      /* No Bootstrap esta regra vencia as do componente (maior especificidade). */
      .fc-form-floating > :disabled ~ label {
        color: #6c757d;
      }

      :host {
        display: block;
        min-width: 0;
        max-width: 100%;
        --alg-select-box-height: 36px;
        --alg-select-box-font-size: 14px;
      }

      :host(.floating-label) {
        --alg-select-box-height: 51px;
        min-height: 51px;
        --alg-select-box-font-size: 14px;
      }


      :host(.alg-select-box--sm) {
        --alg-select-box-height: 30px;
        --alg-select-box-font-size: 13px;
      }

      :host(.alg-select-box--lg) {
        --alg-select-box-height: 44px;
        --alg-select-box-font-size: 16px;
      }

      :host(.alg-select-box--search) {
        display: flex;
        flex: 1 1 auto;
        width: 1%;
        min-width: 0;
      }

      .alg-select-box-wrap {
        position: relative;
        width: 100%;
      }

      .alg-select-box-trigger {
        width: 100%;
        min-width: 0;
        height: var(--alg-select-box-height);
        border-radius: 6px;
        border: 1px solid #d0d4e4;
        box-shadow: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        position: relative;
        text-align: left;
        background: #fff;
        transition: all 0.2s ease;
        font-size: var(--alg-select-box-font-size);
      }

      .alg-select-box-trigger .flabel {
        padding: 7.7px 42px 7.7px 14px !important;
      }

      .form-floating-box .alg-select-box-wrap .alg-select-box-trigger {
        padding-top: 2px;
        padding-bottom: 2px;
      }

      .alg-select-box-trigger.disabled,
      .alg-select-box-trigger:disabled {
        background: #f3f4f6;
        opacity: 0.8;
        pointer-events: none;
      }

      .alg-select-box-trigger.fc-form-select {
        background-image: none !important;
      }

      .alg-select-box-trigger.fc-form-select:focus {
        background-image: none !important;
      }

      .alg-select-box-text {
        display: block;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        padding-right: 6px;
        color: #0b141e;
        flex: 1;
        transition: all 0.2s ease;
        font-size: var(--alg-select-box-font-size);
        line-height: 1.2;
      }

      .alg-select-box-text.alg-select-box-placeholder {
        color: #6c757d;
      }

      .alg-select-box-caret {
        position: absolute;
        right: 10px;
        top: 50%;
        width: 0;
        height: 0;
        transform: translateY(-50%) rotate(0deg);
        border-left: 4px solid transparent;
        border-right: 4px solid transparent;
        border-top: 5px solid #546680;
        opacity: 0.9;
        pointer-events: none;
        transition: transform 0.2s ease;
      }

      .alg-select-box-caret.open {
        transform: translateY(-50%) rotate(180deg);
      }

      .alg-select-box-clear {
        position: absolute;
        right: 28px;
        top: 50%;
        transform: translateY(-50%);
        font-size: 18px;
        font-weight: 400;
        color: #6c757d;
        cursor: pointer;
        line-height: 1;
        padding: 2px 4px;
        border-radius: 4px;
        z-index: 2;
        transition: all 0.15s ease;
      }

      .alg-select-box-clear:hover {
        background: rgba(0, 0, 0, 0.05);
        color: #dc3545;
      }

      .alg-select-box-trigger:focus {
        outline: none;
        border-color: rgb(0, 134, 192);
        box-shadow: 0 0 0 4px rgba(0, 134, 192, 0.12);
      }

      :host(.alg-select-box--search) .alg-select-box-field,
      :host(.alg-select-box--search) .alg-select-box-wrap {
        display: flex;
        flex: 1 1 auto;
        width: 100%;
        min-width: 0;
      }

      :host(.alg-select-box--search) .alg-select-box-wrap > label {
        display: none;
      }

      :host(.alg-select-box--search) .alg-select-box-trigger {
        height: auto;
        min-height: var(--alg-select-box-height);
        border: 0;
        border-radius: 0 3.5px 3.5px 0;
        background-color: transparent;
        box-shadow: none;
      }

      :host(.alg-select-box--search) .alg-select-box-trigger:focus {
        border-color: transparent;
        box-shadow: none;
      }

      .alg-select-box-trigger.is-invalid,
      .alg-select-box-trigger.is-invalid:focus {
        border-color: #dc3545;
      }

      .alg-select-box-trigger.is-invalid:focus {
        box-shadow: 0 0 0 4px rgba(220, 53, 69, 0.16);
      }

      .alg-select-box-trigger.is-valid,
      .alg-select-box-trigger.is-valid:focus {
        border-color: #198754;
      }

      .alg-select-box-trigger.is-valid:focus {
        box-shadow: 0 0 0 4px rgba(25, 135, 84, 0.16);
      }

      .form-floating-box {
        position: relative;
      }

      .form-floating-box > .alg-select-box-wrap {
        position: relative;
      }

      .form-floating-box > label {
        position: absolute;
        top: 9px;
        left: 10px;
        padding: 0 4px;
        margin: 0;
        pointer-events: none;
        transform-origin: top left;
        transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        color: #6c757d;
        z-index: 2;
        font-size: 14px;
        font-weight: 400;
        line-height: 1.2;
        background: transparent;
      }

      .form-floating-box.alg-select-box-floating-placeholder > label,
      .form-floating-box:has(.alg-select-box-trigger:focus) > label,
      .form-floating-box:has(.alg-select-box-trigger.has-value) > label {
        top: -7px;
        left: 15px;
        padding: 0 4px;
        background: #fff;
        color: #6c757d;
        font-size: 11px;
        transform: scale(1);
        height: 13px;
      }

      .form-floating-box:has(.alg-select-box-trigger:focus) > label {
        color: rgb(0, 134, 192);
      }

      @supports not selector(:has(*)) {
        .form-floating-box .alg-select-box-trigger:focus ~ label,
        .form-floating-box .alg-select-box-trigger.has-value ~ label {
          top: -7px;
          left: 15px;
          padding: 0 4px;
          background: #fff;
          color: #6c757d;
          font-size: 11px;
          transform: scale(1);
          height: 13px;
        }

        .form-floating-box .alg-select-box-trigger:focus ~ label {
          color: rgb(0, 134, 192);
        }

      }

      .form-floating-box .alg-select-box-text.alg-select-box-placeholder {
        color: transparent;
      }

      .form-floating-box.alg-select-box-floating-placeholder .alg-select-box-text.alg-select-box-placeholder {
        color: #6c757d;
      }

      .form-floating-box .alg-select-box-trigger.has-value .alg-select-box-text {
        color: #0b141e;
      }

      .alg-select-box-panel {
        position: absolute;
        z-index: 1055;
        top: calc(100% + 4px);
        left: 0;
        width: 100%;
        background: #fff;
        border: 1px solid #d0d4e4;
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
        overflow: hidden;
        animation: slideDown 0.2s ease;
      }

      .alg-select-box-panel.alg-select-box-panel--top:not(.alg-select-box-panel--overlay) {
        top: auto;
        bottom: calc(100% + 4px);
        animation: slideUp 0.2s ease;
      }

      .alg-select-box-panel.alg-select-box-panel--overlay {
        position: static;
        top: auto;
        left: auto;
        margin-top: 0;
      }

      .alg-select-box-panel.alg-select-box-panel--auto-width {
        display: inline-block;
        width: max-content;
      }

      .alg-select-box-panel--auto-width .alg-select-box-search .fc-form-control {
        width: 100%;
        min-width: 140px;
      }

      .alg-select-box-panel--auto-width .alg-select-box-options {
        width: 100%;
        min-width: max-content;
      }

      .alg-select-box-panel--auto-width .alg-select-box-option {
        display: block;
        width: 100%;
        white-space: nowrap;
      }

      .alg-select-box-panel--auto-width .alg-select-box-option-checkbox {
        white-space: nowrap;
      }

      @keyframes slideDown {
        from {
          opacity: 0;
          transform: translateY(-10px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @keyframes slideUp {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .alg-select-box-search {
        padding: 8px;
        border-bottom: 1px solid #e9ecef;
        background: #fff;
      }

      .alg-select-box-search .fc-form-control {
        border-radius: 6px;
        padding: 6px 10px;
        border: 1px solid #d0d4e4;
        box-shadow: none;
        transition: all 0.15s ease;
        font-size: 13px;
        height: 32px;
      }

      .alg-select-box-search .fc-form-control:focus {
        border-color: rgb(0, 134, 192);
        box-shadow: 0 0 0 3px rgba(0, 134, 192, 0.12);
      }

      .alg-select-box-quick-filters {
        padding: 8px 12px;
        background: #f8f9fa;
        border-bottom: 1px solid #e9ecef;
      }

      .alg-select-box-cb {
        position: relative;
      }

      .alg-select-box-cb-input:not(:checked),
      .alg-select-box-cb-input:checked {
        position: absolute;
        left: 0;
        opacity: 0.01;
      }

      .alg-select-box-cb-input:not(:checked) + .alg-select-box-cb-label,
      .alg-select-box-cb-input:checked + .alg-select-box-cb-label {
        position: relative;
        padding-left: 2.3em;
        cursor: pointer;
        user-select: none;
      }

      .alg-select-box-cb-input:not(:checked) + .alg-select-box-cb-label:before,
      .alg-select-box-cb-input:checked + .alg-select-box-cb-label:before {
        content: '';
        position: absolute;
        left: 0;
        top: 0.05em;
        width: 1.4em;
        height: 1.4em;
        border: 1px solid #aaa;
        background: #fff;
        border-radius: 0.2em;
        box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.1), 0 0 0 rgba(203, 34, 237, 0.2);
        transition: all 0.275s;
      }

      .alg-select-box-cb-input:not(:checked) + .alg-select-box-cb-label:after,
      .alg-select-box-cb-input:checked + .alg-select-box-cb-label:after {
        content: '✕';
        position: absolute;
        top: 0.58em;
        left: 0.18em;
        font-size: 1.35em;
        color: #cb22ed;
        line-height: 0;
        transition: all 0.2s;
      }

      .alg-select-box-cb-input:not(:checked) + .alg-select-box-cb-label:after {
        opacity: 0;
        transform: scale(0) rotate(45deg);
      }

      .alg-select-box-cb-input:checked + .alg-select-box-cb-label:after {
        opacity: 1;
        transform: scale(1) rotate(0);
      }

      .alg-select-box-cb-label.is-indeterminate:after {
        content: '–';
        opacity: 1;
        transform: none;
        top: 0.62em;
        left: 0.32em;
        font-size: 1.4em;
      }

      .alg-select-box-cb-input:disabled:not(:checked) + .alg-select-box-cb-label:before,
      .alg-select-box-cb-input:disabled:checked + .alg-select-box-cb-label:before {
        box-shadow: none;
        border-color: #bbb;
        background-color: #e9e9e9;
      }

      .alg-select-box-cb-input:disabled:checked + .alg-select-box-cb-label:after {
        color: #777;
      }

      .alg-select-box-cb-input:disabled + .alg-select-box-cb-label {
        color: #aaa;
      }

      .alg-select-box-cb-input:checked:focus + .alg-select-box-cb-label:before,
      .alg-select-box-cb-input:not(:checked):focus + .alg-select-box-cb-label:before {
        box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.1), 0 0 0 6px rgba(203, 34, 237, 0.2);
      }

      .alg-select-box-options {
        max-height: 240px;
        overflow-y: auto;
        padding: 12px;
      }

      .alg-select-box-options::-webkit-scrollbar {
        width: 6px;
      }

      .alg-select-box-options::-webkit-scrollbar-track {
        background: #f1f1f1;
        border-radius: 6px;
      }

      .alg-select-box-options::-webkit-scrollbar-thumb {
        background: #cbd5e0;
        border-radius: 6px;
      }

      .alg-select-box-options::-webkit-scrollbar-thumb:hover {
        background: #a0aec0;
      }

      .alg-select-box-option {
        width: 100%;
        text-align: left;
        border: 0;
        background: transparent;
        padding: 8px 10px;
        border-radius: 6px;
        cursor: pointer;
        color: #0b141e;
        transition: all 0.15s ease;
        font-size: 13px;
        line-height: 1.3;
      }

      .alg-select-box-option:hover,
      .alg-select-box-option.focused {
        background: rgba(0, 134, 192, 0.1);
      }

      .alg-select-box-option.selected {
        background: rgba(0, 134, 192, 0.15);
        font-weight: 500;
        color: rgb(0, 134, 192);
      }

      .alg-select-box-option-checkbox {
        padding: 6px 10px;
        display: flex;
        align-items: center;
        border-radius: 6px;
        transition: all 0.15s ease;
      }

      .alg-select-box-option-checkbox:hover,
      .alg-select-box-option-checkbox.focused {
        background: rgba(0, 134, 192, 0.05);
      }

      .alg-select-box-option-checkbox .fc-form-check-input {
        margin-top: 0;
        margin-right: 0;
      }

      .alg-select-box-option-checkbox .fc-form-check-label {
        flex: 1;
        font-size: 13px;
        color: #0b141e;
        cursor: pointer;
        margin-bottom: 0;
        line-height: 1.3;
      }

      .alg-select-box-empty,
      .alg-select-box-loading {
        padding: 12px 10px;
        color: #6c757d;
        font-size: 13px;
        text-align: center;
      }

      .alg-select-box-loading {
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* ── Loading spinner no trigger ──────────────────────────────────────── */
      .alg-select-box-loading-trigger {
        position: absolute;
        right: 28px;
        top: 50%;
        transform: translateY(-50%);
        display: flex;
        align-items: center;
        pointer-events: none;
        z-index: 2;
      }

      .alg-select-box-loading-trigger .fc-spinner-border {
        width: 14px;
        height: 14px;
        border-width: 2px;
        color: rgb(0, 134, 192);
      }

      /* Suaviza a transição do caret */
      .alg-select-box-trigger .alg-select-box-caret {
        transition: opacity 0.15s ease, transform 0.2s ease;
      }
    `,
  ],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectBox),
      multi: true,
    },
  ],
})
export class SelectBox implements OnInit, AfterViewInit, OnDestroy, ControlValueAccessor {
  private readonly httpClient = inject(HttpClient, {optional: true});
  private readonly apiBase = inject(FORM_CONTROLS_API_BASE);

  /** Só é exigido quando o select usa [endpoint]. */
  private get http(): HttpClient {
    if (!this.httpClient) {
      throw new Error('[alg-select-box] Para usar [endpoint], adicione provideHttpClient() aos providers da aplicação.');
    }
    return this.httpClient;
  }
  private readonly injector = inject(Injector);
  private readonly overlay = inject(Overlay);
  private readonly errorResolver = inject(ValidationErrorResolver);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  uniqueId = `alg-select-box-${Math.random().toString(16).slice(2)}`;

  // Appearance
  appearance = input<SelectAppearance>('default');
  mode = input<SelectAppearance | null>(null, {alias: 'mode'});
  size = input<SelectSize>('md');
  filter = input(false, {transform: booleanAttribute});
  multiple = input(false, {transform: booleanAttribute});
  showLoading = input(false, {transform: booleanAttribute, alias: 'show-loading'});

  // Labels
  label = input('');
  searchPlaceholder = input('Pesquisar...');
  multipleDisplayFormat = input<string>('{count} selecionados');

  // Data source
  data = input<any[]>([]);
  endpoint = input<string | null>(null);
  method = input<'GET' | 'POST'>('GET');
  requestBody = input<any>(null, {alias: 'request-body'});
  endpointParams = input<Record<string, any> | null>(null, {alias: 'endpoint-params'});

  // Endpoint pagination
  endpointPagination = input(false, {alias: 'endpoint-pagination', transform: booleanAttribute});
  paginationMode = input<PaginationMode>('none', {alias: 'pagination-mode'});
  pageParam = input('page', {alias: 'page-param'});
  limitParam = input('limit', {alias: 'limit-param'});
  pageSize = input(20, {alias: 'page-size', transform: numberAttribute});
  paginationThreshold = input(48, {alias: 'pagination-threshold'});
  responseDataPath = input('data', {alias: 'response-data-path'});
  responsePagePath = input('page', {alias: 'response-page-path'});
  responseTotalPagesPath = input('totalPages', {alias: 'response-total-pages-path'});
  responseTotalPath = input('total', {alias: 'response-total-path'});

  // Fields
  valueField = input<string>('id', {alias: 'field-value'});
  labelField = input<string>('text', {alias: 'field-text'});
  displayWith = input<SelectDisplayWith | null>(null, {alias: 'display-with'});

  // Quick Filters
  quickFilters = input<QuickFilter[]>([]);

  // Texts
  placeholder = input<string | null | undefined>(undefined);
  notFoundMessage = input<string>('Nenhum resultado encontrado');
  helpText = input<string | null>(null, {alias: 'help-text'});

  // Validation / feedback
  errorMap = input<Record<string, string | ((field: string, error: any) => string)>>({});
  private readonly fcDefaults = inject(FORM_CONTROLS_DEFAULTS);
  /** `no-valid-border` (ou `no-valid-border="true"`): o campo válido não fica verde. */
  noValidBorder = input<boolean | undefined, unknown>(undefined, {alias: 'no-valid-border', transform: booleanAttribute});
  /** Nome antigo (inverso de `no-valid-border`); mantido por compatibilidade. */
  showSuccessIconInput = input<boolean | undefined, unknown>(undefined, {alias: 'show-success-icon', transform: booleanAttribute});
  readonly showSuccessIcon = computed(() =>
    resolveShowValidBorder(this.noValidBorder(), this.showSuccessIconInput(), this.fcDefaults));
  showErrorIcon = input(this.fcDefaults.showErrorIcon, {alias: 'show-error-icon', transform: booleanAttribute});
  validMessage = input<string | null>(null, {alias: 'valid-message'});
  errorMessage = input('', {alias: 'error-message'});
  autoError = input(false, {alias: 'auto-error', transform: booleanAttribute});
  autoErrorLabel = input<string | null>(null, {alias: 'auto-error-label'});
  error = input(false, {transform: booleanAttribute});


  readonly effectiveAppearance = computed<SelectAppearance>(() => this.mode() ?? this.appearance());

  readonly isFloatingLabel = computed(() => {
    return this.effectiveAppearance() === 'floating-label';
  });
  readonly isFloating = computed(() => {
    return this.effectiveAppearance() === 'floating-label' || this.effectiveAppearance() === 'floating';
  });
  readonly normalizedSize = computed<'sm' | 'md' | 'lg'>(() => {
    const size = this.size();
    if (size === 'small') return 'sm';
    if (size === 'large') return 'lg';
    return size;
  });

  readonly placeholderText = computed(() => {
    const raw = this.placeholder();
    if (raw == null) return 'Selecione uma opção';
    return String(raw);
  });

  readonly hasPlaceholder = computed(() => {
    const raw = this.placeholder();
    if (raw == null) return false;
    return String(raw).trim().length > 0;
  });

  // Behavior
  allowClear = input(true, {alias: 'allow-clear', transform: booleanAttribute});
  disabled = input(false, {transform: booleanAttribute});
  storeObject = input(false, {alias: 'store-object', transform: booleanAttribute});

  dropdownParent = input<string | null>(null, {alias: 'dropdown-parent'});
  autoWidth = input(false, {alias: 'auto-width', transform: booleanAttribute});
  autoWidthInput = input(true, {alias: 'auto-width-input', transform: booleanAttribute});
  dropdownWidth = input<string | number | null>(null, {alias: 'dropdown-width'});
  dropdownMinWidth = input<string | number | null>(null, {alias: 'dropdown-min-width'});
  dropdownMaxWidth = input<string | number | null>(null, {alias: 'dropdown-max-width'});
  dropdownPosition = input<DropdownPosition>('auto', {alias: 'dropdown-position'});
  defaultValue = input<any>(null, {alias: 'default-value'});
  defaultValueField = input<string | null>(null, {alias: 'default-value-field'});

  readonly useOverlayDropdown = computed(() => {
    const raw = (this.dropdownParent() ?? '').toString().trim().toLowerCase();
    return raw === 'body' || raw === 'document.body';
  });

  readonly contentAutoWidth = computed(() => this.autoWidth());
  readonly inputAutoWidth = computed(() => !this.autoWidth() && this.autoWidthInput());

  readonly effectiveDropdownWidth = computed(() => {
    const explicit = this.normalizeCssSize(this.dropdownWidth());
    if (explicit !== '') return explicit;
    if (this.inputAutoWidth()) return '';
    return this.contentAutoWidth() ? 'max-content' : '';
  });

  readonly effectiveOverlayWidth = computed(() => {
    const explicit = this.normalizeCssSize(this.dropdownWidth());
    return explicit !== '' ? explicit : '';
  });

  readonly panelWidth = computed(() => this.effectiveDropdownWidth());
  readonly panelMinWidth = computed(() => this.normalizeCssSize(this.dropdownMinWidth()));
  readonly panelMaxWidth = computed(() => this.normalizeCssSize(this.dropdownMaxWidth()));
  readonly overlayWidth = computed(() => this.effectiveOverlayWidth());
  readonly overlayMaxWidth = computed(() => this.normalizeCssSize(this.dropdownMaxWidth()));

  private readonly panelPlacement = signal<'top' | 'bottom'>('bottom');
  readonly panelPosition = computed<'top' | 'bottom'>(() => {
    const pref = this.normalizeDropdownPosition(this.dropdownPosition());
    return pref === 'auto' ? this.panelPlacement() : pref;
  });

  private readonly overlayPositionBottom: ConnectedPosition = {
    originX: 'start',
    originY: 'bottom',
    overlayX: 'start',
    overlayY: 'top',
    offsetY: 4,
  };
  private readonly overlayPositionTop: ConnectedPosition = {
    originX: 'start',
    originY: 'top',
    overlayX: 'start',
    overlayY: 'bottom',
    offsetY: -4,
  };
  readonly overlayPositions = computed<ConnectedPosition[]>(() => {
    const raw = this.normalizeDropdownPosition(this.dropdownPosition());
    if (raw === 'top') return [this.overlayPositionTop];
    if (raw === 'bottom') return [this.overlayPositionBottom];
    return [this.overlayPositionBottom, this.overlayPositionTop];
  });
  readonly overlayScrollStrategy = this.overlay.scrollStrategies.reposition();
  readonly overlayMinWidth = signal<string | number>('');

  /**
   * ======================
   * Remote Search (endpoint)
   * ======================
   * Se true e houver endpoint, NÃO carrega ao iniciar.
   * Só carrega quando digitar no campo search.
   */
  remoteSearch = input(false, {alias: 'remote-search', transform: booleanAttribute});
  remoteSearchMinChars = input(3, {alias: 'remote-search-min-chars', transform: numberAttribute});
  remoteSearchDebounce = input(350, {alias: 'remote-search-debounce'});
  remoteSearchParam = input('q', {alias: 'remote-search-param'});
  searchDefaultParam = input<string | null>(null, {alias: 'search-default-param'});

  /**
   * Quando true, o texto digitado no campo NAO e apagado ao fechar o dropdown
   * sem selecionar uma opcao, e o `searchTermChange` NAO recebe o reset (`''`).
   * Util para paginas que usam o `alg-select-box` como caixa de busca alimentando
   * um filtro externo (ex.: pesquisa-curso), onde o termo digitado precisa
   * continuar valendo apos o usuario sair do campo. Sem afeitos para outros
   * consumidores (default false preserva o comportamento anterior).
   */
  preserveSearchOnClose = input(false, {
    alias: 'preserve-search-on-close',
    transform: booleanAttribute,
  });

  /**
   * Headers para requests do endpoint
   * Ex: [headers]="{ Authorization: 'Bearer ...' }"
   */
  headers = input<Record<string, string> | null>(null);
  requestHeaders = input<Record<string, string> | null>(null, {alias: 'request-headers'});

  // CVA model
  value = model<any>(null);

  // Outputs
  selectedItemChange = output<any>();
  cleared = output<void>();
  /** Emite o texto digitado no campo (com debounce). Útil para filtrar listas externas. */
  searchTermChange = output<string>();

  protected ngControl: NgControl | null = null;
  private statusSub?: Subscription;
  private touched = false;
  private readonly validationTick = signal(0);

  // State
  isLoading = signal(false);
  isLoadingMore = signal(false);
  open = signal(false);
  search = signal('');
  isFocused = signal(false);
  focusedIndex = signal<number>(-1);
  dropdownClosed = output<void>();
  // View refs
  private readonly trigger = viewChild<ElementRef<HTMLElement>>('trigger');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private destroyed = false;
  private isUpdatingFromModel = false;
  private readonly cvaDisabled = signal(false);
  private readonly internalData = signal<any[]>([]);
  private readonly currentPage = signal(1);
  private readonly totalPages = signal<number | null>(null);
  private readonly totalItems = signal<number | null>(null);
  private readonly hasMore = signal(false);
  private lastRemoteTerm = '';
  private readonly resolvingDefaultToken = signal<string | null>(null);
  private readonly resolvedDefaultTokens = new Set<string>();
  private readonly optionTemplateHost = contentChild(SelectBoxTemplate);
  readonly optionTemplateRef = computed<TemplateRef<any> | null>(() => {
    return this.optionTemplateHost()?.template() ?? null;
  });
  private readonly panelEl = viewChild<ElementRef<HTMLElement>>('panel');

  // ===== Remote Search internals =====
  private readonly remoteTerm$ = new Subject<string>();
  private remoteSub: Subscription | null = null;

  // ===== Search term (emissão externa com debounce) =====
  private readonly searchTerm$ = new Subject<string>();
  private searchTermSub: Subscription | null = null;

  // Options normalized
  readonly options = computed<Opt[]>(() => {
    const items = this.internalData() ?? [];
    const vf = this.valueField();
    const lf = this.labelField();
    const displayWith = this.displayWith();

    return items
      .map((it) => {
        const id = it?.[vf];

        let text: string;
        if (displayWith) {
          text = displayWith(it) ?? '';
        } else if (lf.includes('{') && lf.includes('}')) {
          text = this.parseTemplate(lf, it);
        } else {
          text = it?.[lf] ?? it?.text ?? it?.name ?? it?.label ?? String(id ?? '');
        }

        return {id: id == null ? '' : String(id), text: String(text ?? ''), raw: it};
      })
      .filter((x) => x.id !== '');
  });

  private readonly isRemoteMode = computed(() => {
    const ep = (this.endpoint() ?? '').toString().trim();
    return !!ep && this.remoteSearch();
  });

  readonly canPaginate = computed(() => {
    const ep = (this.endpoint() ?? '').toString().trim();
    return !!ep && this.endpointPagination();
  });

  readonly normalizedPaginationMode = computed<PaginationMode>(() => {
    if (!this.canPaginate()) return 'none';
    const raw = (this.paginationMode() ?? 'none').toString().trim().toLowerCase();
    if (raw === 'infinite') return 'infinite';
    if (raw === 'button') return 'button';
    return 'none';
  });

  readonly showLoadMoreButton = computed(() => {
    return this.normalizedPaginationMode() === 'button' && this.hasMore() && !this.isLoading();
  });

  readonly showLoadingMoreInline = computed(() => {
    return this.isLoadingMore() && this.normalizedPaginationMode() === 'infinite';
  });

  readonly effectiveLoading = computed(() => {
    return this.isLoading() || this.showLoading() || !!this.resolvingDefaultToken();
  });

  readonly shouldFilterOptions = computed(() => {
    return this.filter() || this.effectiveAppearance() === 'search';
  });

  readonly emptyMessage = computed(() => {
    if (this.isRemoteMode()) {
      const min = Math.max(1, Number(this.remoteSearchMinChars() ?? 1));
      const q = (this.search() ?? '').trim();
      if (q.length < min) return `Digite ao menos ${min} caracteres para pesquisar`;
      return this.notFoundMessage();
    }
    return this.notFoundMessage();
  });

  // Filtered options
  readonly filteredOptions = computed<Opt[]>(() => {
    const list = this.options();

    // Se remote mode, o servidor já devolve filtrado (não filtramos de novo no cliente)
    if (this.isRemoteMode()) return list;

    if (!this.shouldFilterOptions()) return list;
    const q = normalizeText((this.search() ?? '').trim());
    if (!q) return list;

    return list.filter((o) => normalizeText(o.text).includes(q) || String(o.id).toLowerCase().includes(q));
  });

  // Selected token/text (single)
  readonly selectedToken = computed(() => this.getValueToken() ?? '');
  readonly selectedText = computed(() => {
    const token = this.selectedToken();
    if (!token) return '';
    const hit = this.options().find((o) => o.id === token);
    return hit?.text ?? '';
  });

  // Multiple selection tokens
  readonly selectedTokens = computed(() => {
    if (!this.multiple()) return [];
    const val = this.value();
    if (!Array.isArray(val)) return [];

    return val
      .map((v) => {
        if (typeof v === 'object') {
          const vf = this.valueField();
          return String((v as any)?.[vf] ?? '');
        }
        return String(v);
      })
      .filter(Boolean);
  });

  // Helper para floating label
  readonly hasValue = computed(() => {
    const val = this.value();
    if (this.multiple()) return Array.isArray(val) && val.length > 0;
    return val != null && val !== '' && val !== '-';
  });

  readonly showFloatingPlaceholder = computed(() => {
    if (this.effectiveAppearance() !== 'floating') return false;
    return this.hasPlaceholder() && !this.hasValue();
  });

  readonly searchDisplayText = computed(() => {
    if (this.open() || this.search()) return this.search();
    return this.selectedText();
  });

  readonly isInvalid = computed(() => {
    this.validationTick();
    if (this.error()) return true;

    const control = this.getControl();
    if (!control) return false;
    if (!control.invalid) return false;

    return control.touched || control.dirty || this.touched;
  });

  readonly isValid = computed(() => {
    this.validationTick();
    const control = this.getControl();
    if (!control) return false;
    if (!control.valid) return false;

    return control.touched || control.dirty || this.touched;
  });

  readonly triggerInvalid = computed(() => this.showErrorIcon() && this.isInvalid());
  readonly triggerValid = computed(() => this.showSuccessIcon() && this.isValid());

  readonly autoErrorMessage = computed(() => {
    this.validationTick();
    if (!this.autoError()) return '';

    const control = this.getControl();
    if (!control || !control.errors) return '';

    const fieldLabel = this.autoErrorLabel()
      ?? (this.label()?.trim() ? this.label() : 'Campo');

    const custom = this.resolveCustomError(fieldLabel, control.errors);
    if (custom) return custom;

    return this.errorResolver.resolve(fieldLabel, control.errors);
  });

  readonly showErrorFeedback = computed(() => {
    return this.isInvalid() && (!!this.errorMessage() || this.error() || !!this.autoErrorMessage());
  });

  // CVA callbacks
  private onChange: (value: any) => void = () => {
  };
  private onTouched: () => void = () => {
  };

  constructor() {
    // Load source
    effect(
      () => {
        const ep = (this.endpoint() ?? '').toString().trim();
        if (ep) {
          this.resetPaginationState();
          // Remote mode: NÃO carrega automaticamente
          if (this.remoteSearch()) {
            this.internalData.set([]); // limpa (mostra "digite X caracteres")
            this.setupRemoteSearchPipeline();
            return;
          }

          // Modo normal: carrega tudo (ou primeira página em modo paginado)
          if (this.canPaginate()) {
            this.loadEndpointPage(ep, {page: 1, append: false});
          } else {
            this.loadFromEndpoint(ep);
          }
          return;
        }

        this.resetPaginationState();
        this.teardownRemoteSearchPipeline();
        this.internalData.set(this.data() ?? []);
      }
    );

    // Appearance changes
    effect(() => {
      this.effectiveAppearance();
      this.open.set(false);
      this.search.set('');
    });

    // Emite o termo digitado com debounce para consumidores externos
    this.searchTermSub = this.searchTerm$
      .pipe(debounceTime(250), distinctUntilChanged())
      .subscribe((term) => {
        if (!this.destroyed) {
          this.searchTermChange.emit(term);
        }
      });

    // Resolve valor inicial no endpoint quando o item ainda não está em memória
    effect(() => {
      const ep = (this.endpoint() ?? '').toString().trim();
      if (!ep || this.multiple()) return;

      const token = this.getValueToken();
      if (!token) return;

      // Importante: se estiver carregando os dados completos do endpoint,
      // esperamos terminar para ver se o item já vem no pacote principal.
      // Isso evita disparar uma requisição extra para o mesmo item.
      if (this.isLoading()) return;

      const alreadyLoaded = this.options().some((o) => this.equalsLoose(o.id, token));
      if (alreadyLoaded) return;

      const paramName =
        String(this.searchDefaultParam() ?? '').trim() ||
        String(this.valueField() ?? '').trim() ||
        'id';
      const key = `${ep}|${paramName}|${token}`;
      if (this.resolvedDefaultTokens.has(key)) return;
      if (this.resolvingDefaultToken() === token) return;

      this.resolvingDefaultToken.set(token);
      this.fetchDefaultItemByValue(ep, token, paramName)
        .pipe(
          take(1),
          finalize(() => this.resolvingDefaultToken.set(null))
        )
        .subscribe({
          next: (item) => {
            if (item != null) {
              this.internalData.set(this.uniqueByValueField([item, ...this.internalData()]));
            }
            this.resolvedDefaultTokens.add(key);
          },
          error: (err) => {
            console.error('[SelectBox] Erro ao resolver valor default no endpoint', err);
          },
        });
    });

    // Resolve defaultValue via defaultValueField se disponível
    effect(() => {
      const dv = this.defaultValue();
      const dvf = this.defaultValueField();
      const ep = (this.endpoint() ?? '').toString().trim();

      // Só agimos se tivermos um default value e um campo para buscar,
      // e se o valor atual do componente ainda estiver vazio.
      if (!dv || !dvf || this.value() != null) return;

      const data = this.internalData();
      const found = data.find(it => this.equalsLoose(this.getByPath(it, dvf), dv));

      if (found) {
        untracked(() => {
          const val = this.getByPath(found, this.valueField());
          if (val != null) {
            this.applyTokenAsValue(String(val));
          }
        });
        return;
      }

      // Se não encontrou na memória e temos endpoint, tentamos buscar pontualmente pelo campo alternativo
      if (ep && !this.isLoading() && !this.isRemoteMode()) {
        const key = `dfv|${ep}|${dvf}|${dv}`;
        if (this.resolvedDefaultTokens.has(key)) return;

        untracked(() => {
          this.fetchDefaultItemByValue(ep, dv, dvf)
            .pipe(take(1))
            .subscribe(item => {
              if (item) {
                this.internalData.set(this.uniqueByValueField([item, ...this.internalData()]));
                const val = this.getByPath(item, this.valueField());
                if (val != null) {
                  this.applyTokenAsValue(String(val));
                }
              }
              this.resolvedDefaultTokens.add(key);
            });
        });
      }
    });

    // Reset focused index when opening
    effect(() => {
      if (this.open()) {
        this.focusedIndex.set(-1);
      }
    });

    // Quando abrir, se for remote e já tiver termo suficiente, dispara
    effect(() => {
      const isOpen = this.open();
      if (!isOpen) return;
      if (!this.isRemoteMode()) return;

      const q = (this.search() ?? '').trim();
      const min = Math.max(1, Number(this.remoteSearchMinChars() ?? 1));
      if (q.length >= min) this.remoteTerm$.next(q);
    });

    // Auto-position dropdown when opening (default/floating modes)
    effect((onCleanup) => {
      const isOpen = this.open();
      if (!isOpen) return;
      if (!this.isBrowser) return;

      const pref = this.normalizeDropdownPosition(this.dropdownPosition());
      if (pref !== 'auto') {
        this.panelPlacement.set(pref);
        return;
      }

      const update = () => this.schedulePanelPlacementUpdate();
      update();

      const onResize = () => update();
      window.addEventListener('resize', onResize);
      window.addEventListener('scroll', onResize, true);

      onCleanup(() => {
        window.removeEventListener('resize', onResize);
        window.removeEventListener('scroll', onResize, true);
      });
    });
  }

  ngOnInit(): void {
    this.ngControl = this.injector.get(NgControl, null, {self: true, optional: true});
    if (this.ngControl && this.ngControl.valueAccessor !== this) {
      this.ngControl.valueAccessor = this;
    }

    this.statusSub = this.ngControl?.control?.statusChanges?.subscribe(() => {
      this.validationTick.update((v) => v + 1);
    });
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }

    this.applyDefaultValueIfNeeded();
    this.setupOutsideClickAndEsc();
  }

  onPanelMouseDown(ev: MouseEvent): void {
    const target = ev.target as HTMLElement | null;
    if (target && (target.closest('input, textarea, select, button, label') || target.tagName === 'INPUT')) return;
    ev.preventDefault();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.teardownRemoteSearchPipeline();
    this.statusSub?.unsubscribe();
    this.searchTermSub?.unsubscribe();
  }

  // ===== CVA =====
  writeValue(value: any): void {
    this.value.set(value);
    this.validationTick.update((v) => v + 1);
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
    this.validationTick.update((v) => v + 1);
  }

  // ===== Custom dropdown =====
  private updateOverlayMinWidth(): void {
    if (!this.useOverlayDropdown()) return;
    const explicitMinWidth = this.normalizeCssSize(this.dropdownMinWidth());
    if (explicitMinWidth !== '') {
      this.overlayMinWidth.set(explicitMinWidth);
      return;
    }

    const explicitWidth = this.normalizeCssSize(this.dropdownWidth());
    if (explicitWidth !== '') {
      this.overlayMinWidth.set('');
      return;
    }

    if (this.contentAutoWidth()) {
      this.overlayMinWidth.set('');
      return;
    }

    const width = this.trigger()?.nativeElement?.offsetWidth;
    if (typeof width === 'number' && width > 0) {
      this.overlayMinWidth.set(width);
    } else {
      this.overlayMinWidth.set('');
    }
  }

  toggle(): void {
    if (this.isDisabled()) return;
    const next = !this.open();
    if (next) this.updateOverlayMinWidth();
    this.open.set(next);

    if (next && this.shouldFilterOptions() && this.effectiveAppearance() !== 'search') {
      queueMicrotask(() => this.searchInput()?.nativeElement?.focus());
    }
  }

  close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.markAsTouched();
    // Quando `preserveSearchOnClose` esta ativo e nao houve selecao, mantemos
    // o texto digitado no campo para que o filtro externo (searchTermChange)
    // continue valendo apos o usuario sair do dropdown.
    const preserveText = this.preserveSearchOnClose() && !this.hasValue();
    if (!preserveText) {
      this.search.set('');
    }
    if (!this.destroyed) {
      this.dropdownClosed.emit();
      // Ao fechar sem seleção, o campo volta a ficar vazio: sincroniza consumidores
      // externos (ex.: filtro de lista) para resetar o termo de busca — a menos
      // que estejamos preservando o texto digitado.
      if (!this.hasValue() && !preserveText) {
        this.searchTerm$.next('');
      }
    }
  }

  public openDropdown(): void {
    if (this.isDisabled()) return;
    this.updateOverlayMinWidth();
    this.open.set(true);
    // se tiver filtro, foca no input
    if (this.shouldFilterOptions() && this.effectiveAppearance() !== 'search') {
      queueMicrotask(() => this.searchInput()?.nativeElement?.focus());
    } else {
      queueMicrotask(() => this.trigger()?.nativeElement?.focus());
    }
  }

  public closeDropdown(): void {
    this.close(); // já emite dropdownClosed
  }

  openSearchDropdown(): void {
    if (this.isDisabled()) return;
    this.updateOverlayMinWidth();
    this.open.set(true);
  }

  onFocus(): void {
    this.isFocused.set(true);
  }

  onSearchAppearanceFocus(): void {
    this.onFocus();
    this.openSearchDropdown();
    queueMicrotask(() => {
      const input = this.trigger()?.nativeElement as HTMLInputElement | undefined;
      input?.select?.();
    });
  }

  onBlur(): void {
    setTimeout(() => {
      if (!this.open()) {
        this.isFocused.set(false);
        this.markAsTouched();
      }
    }, 200);
  }

  onSearchInput(ev: Event): void {
    const term = String((ev as any)?.target?.value ?? '');
    this.search.set(term);
    this.searchTerm$.next(term.trim());

    // Remote mode: digitar dispara (com debounce no pipeline)
    if (this.isRemoteMode()) {
      const q = term.trim();
      const min = Math.max(1, Number(this.remoteSearchMinChars() ?? 1));
      if (q.length < min) {
        this.lastRemoteTerm = '';
        this.resetPaginationState();
        this.internalData.set([]);
        return;
      }

      this.lastRemoteTerm = q;
      this.remoteTerm$.next(q);
    }
  }

  onSearchAppearanceInput(ev: Event): void {
    if (this.isDisabled()) return;
    this.openSearchDropdown();
    this.onSearchInput(ev);
  }

  onOptionsScroll(ev: Event): void {
    if (this.normalizedPaginationMode() !== 'infinite') return;
    this.tryLoadMoreFromScroll(ev);
  }

  onLoadMoreClick(ev: Event): void {
    ev.stopPropagation();
    this.loadNextPage();
  }

  clearFromUi(ev: Event): void {
    ev.stopPropagation();
    if (this.multiple()) {
      this.value.set([]);
      this.onChange([]);
    } else {
      this.applyTokenAsValue(null);
    }
    this.markAsTouched();
    if (!this.destroyed) {
      this.cleared.emit();
      // Roteia o reset pelo mesmo pipeline para vencer qualquer termo pendente no debounce.
      this.searchTerm$.next('');
    }
  }

  selectOption(opt: Opt): void {
    this.applyTokenAsValue(opt.id);
    this.close();
  }

  // Multiple selection
  toggleOption(opt: Opt): void {
    if (!this.multiple()) return;

    const current = this.selectedTokens();
    const index = current.indexOf(opt.id);

    const newTokens = index > -1 ? current.filter((t) => t !== opt.id) : [...current, opt.id];
    this.applyMultipleTokensAsValue(newTokens);
  }

  isSelected(token: string): boolean {
    if (!this.multiple()) return false;
    return this.selectedTokens().includes(token);
  }

  // ========= Quick Filters =========
  toggleQuickFilter(qf: QuickFilter, event: any): void {
    if (this.isDisabled()) return;
    if (event?.target) event.target.indeterminate = false;

    const checked = !!event?.target?.checked;

    const matchingOptions = this.options().filter((opt) => {
      const fieldValue = this.getByPath(opt.raw, qf.field);
      return this.equalsLoose(fieldValue, qf.value);
    });

    if (matchingOptions.length === 0) return;

    if (this.multiple()) {
      const current = this.selectedTokens();
      const matchingIds = matchingOptions.map((o) => o.id);

      if (checked) {
        const combined = [...new Set([...current, ...matchingIds])];
        this.applyMultipleTokensAsValue(combined);
      } else {
        const filtered = current.filter((id) => !matchingIds.includes(id));
        this.applyMultipleTokensAsValue(filtered);
      }
    } else {
      if (checked && matchingOptions.length > 0) {
        this.applyTokenAsValue(matchingOptions[0].id);
        this.close();
      }
    }
  }

  quickFilterState(qf: QuickFilter): { total: number; selected: number; checked: boolean; indeterminate: boolean } {
    const opts = this.options();

    if (!this.multiple()) {
      const match = opts.find((opt) => this.equalsLoose(this.getByPath(opt.raw, qf.field), qf.value));
      const total = match ? 1 : 0;
      const selected = match ? (this.selectedToken() === match.id ? 1 : 0) : 0;
      return {total, selected, checked: total === 1 && selected === 1, indeterminate: false};
    }

    const selectedSet = new Set(this.selectedTokens());
    const matching = opts.filter((opt) => this.equalsLoose(this.getByPath(opt.raw, qf.field), qf.value));

    const total = matching.length;
    const selected = matching.reduce((acc, o) => acc + (selectedSet.has(o.id) ? 1 : 0), 0);

    return {total, selected, checked: total > 0 && selected === total, indeterminate: selected > 0 && selected < total};
  }

  getDisplayText(): string {
    const placeholderText = this.placeholderText();
    const placeholder =
      this.effectiveAppearance() === 'floating'
        ? (this.hasPlaceholder() ? placeholderText : '')
        : placeholderText;

    if (this.multiple()) {
      const selected = this.selectedTokens();
      if (selected.length === 0) return placeholder;

      const format = this.multipleDisplayFormat();
      if (selected.length === 1) {
        const opt = this.options().find((o) => o.id === selected[0]);
        return opt?.text ?? placeholder;
      }

      return format.replace('{count}', String(selected.length));
    }

    return this.selectedText() || placeholder;
  }

  onTriggerKeydown(ev: KeyboardEvent): void {
    if (this.isDisabled()) return;
    this.handleKeydown(ev);
  }

  onSearchKeydown(ev: KeyboardEvent): void {
    this.handleKeydown(ev);
  }

  private handleKeydown(ev: KeyboardEvent): void {
    const options = this.filteredOptions();
    const currentIndex = this.focusedIndex();

    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (!this.open()) {
        this.open.set(true);
        if (this.shouldFilterOptions() && this.effectiveAppearance() !== 'search') {
          queueMicrotask(() => this.searchInput()?.nativeElement?.focus());
        }
      } else {
        const next = currentIndex < options.length - 1 ? currentIndex + 1 : 0;
        this.focusedIndex.set(next);
        this.scrollToFocused();
      }
      return;
    }

    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (this.open()) {
        const prev = currentIndex > 0 ? currentIndex - 1 : options.length - 1;
        this.focusedIndex.set(prev);
        this.scrollToFocused();
      }
      return;
    }

    if (ev.key === 'Enter') {
      if (this.open()) {
        if (currentIndex >= 0 && currentIndex < options.length) {
          ev.preventDefault();
          const opt = options[currentIndex];
          if (this.multiple()) {
            this.toggleOption(opt);
          } else {
            this.selectOption(opt);
            this.trigger()?.nativeElement?.focus();
          }
        } else if (ev.target === this.trigger()?.nativeElement) {
          // Se estiver no trigger e nada focado, apenas fecha (comportamento original toggle)
          ev.preventDefault();
          this.toggle();
        }
      } else if (ev.target === this.trigger()?.nativeElement) {
        ev.preventDefault();
        this.toggle();
      }
      return;
    }

    if (ev.key === 'Escape') {
      if (this.open()) {
        ev.preventDefault();
        this.close();
        this.trigger()?.nativeElement?.focus();
      } else {
        // Se já estiver fechado, limpa a seleção
        ev.preventDefault();
        this.clearFromUi(ev);
      }
      return;
    }

    if (ev.key === 'Delete') {
      if (!this.open()) {
        ev.preventDefault();
        this.clearFromUi(ev);
      }
      return;
    }

    if (ev.key === ' ' && ev.target === this.trigger()?.nativeElement) {
      if (!this.open()) {
        ev.preventDefault();
        this.toggle();
      }
    }
  }

  private scrollToFocused(): void {
    if (!this.isBrowser) {
      return;
    }

    queueMicrotask(() => {
      const activeEl = document.querySelector(`.alg-select-box-panel .focused`);
      if (activeEl) {
        activeEl.scrollIntoView({block: 'nearest', inline: 'nearest'});
      }
    });
  }

  private setupOutsideClickAndEsc(): void {
    if (!this.isBrowser) {
      return;
    }

    effect(
      (onCleanup) => {
        const isOpen = this.open();
        if (!isOpen) return;

        const controller = new AbortController();
        const {signal} = controller;

        const onDocMouseDown = (e: MouseEvent) => {
          if (!this.open() || this.useOverlayDropdown()) return;
          if (e.defaultPrevented || e.button !== 0) return;

          const host = (this.trigger()?.nativeElement as HTMLElement | undefined)?.closest('alg-select-box') ?? null;
          if (!host) return;

          const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
          if (Array.isArray(path) && path.includes(host)) return;

          const target = e.target as Node | null;
          if (target && host.contains(target)) return;

          this.close();
        };

        const onDocKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Escape' && this.open()) this.close();
        };

        document.addEventListener('keydown', onDocKeyDown, {signal});
        if (!this.useOverlayDropdown()) {
          document.addEventListener('mousedown', onDocMouseDown, {passive: true, signal});
        }

        onCleanup(() => controller.abort());
      },
      {injector: this.injector}
    );
  }

  protected toSafeId(v: any): string {
    return String(v ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  private getByPath(obj: any, path: string): any {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((acc: any, key: string) => {
      if (acc == null) return undefined;
      return acc[key];
    }, obj);
  }

  private equalsLoose(a: any, b: any): boolean {
    if (a == null || b == null) return false;
    return a === b || String(a) === String(b);
  }

  private resetPaginationState(): void {
    this.currentPage.set(1);
    this.totalPages.set(null);
    this.totalItems.set(null);
    this.hasMore.set(false);
    this.lastRemoteTerm = '';
    this.isLoadingMore.set(false);
  }

  private tryLoadMoreFromScroll(ev: Event): void {
    if (!this.canPaginate() || !this.hasMore() || this.isLoading() || this.isLoadingMore()) return;
    const el = ev.target as HTMLElement | null;
    if (!el) return;

    const threshold = Math.max(8, Number(this.paginationThreshold() ?? 48));
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceToBottom <= threshold) {
      this.loadNextPage();
    }
  }

  private loadNextPage(): void {
    if (!this.canPaginate() || !this.hasMore() || this.isLoading() || this.isLoadingMore()) return;
    const ep = (this.endpoint() ?? '').toString().trim();
    if (!ep) return;
    const nextPage = this.currentPage() + 1;
    this.loadEndpointPage(ep, {page: nextPage, append: true, term: this.lastRemoteTerm});
  }

  private normalizeEndpointResponse(
    res: any,
    requestedPage: number
  ): { items: any[]; page: number; totalPages: number | null; total: number | null } {
    const dataPath = String(this.responseDataPath() ?? 'data').trim();
    const pagePath = String(this.responsePagePath() ?? 'page').trim();
    const totalPagesPath = String(this.responseTotalPagesPath() ?? 'totalPages').trim();
    const totalPath = String(this.responseTotalPath() ?? 'total').trim();

    const sourceItems =
      Array.isArray(res)
        ? res
        : (Array.isArray(this.getByPath(res, dataPath))
          ? this.getByPath(res, dataPath)
          : (this.hasValueField(res) ? [res] : []));

    const currentPageRaw = Array.isArray(res) ? requestedPage : this.getByPath(res, pagePath);
    const totalPagesRaw = Array.isArray(res) ? null : this.getByPath(res, totalPagesPath);
    const totalRaw = Array.isArray(res) ? null : this.getByPath(res, totalPath);

    const currentPage = this.toPositiveInt(currentPageRaw, requestedPage) ?? requestedPage;
    const totalPages = this.toPositiveInt(totalPagesRaw, null);
    const total = this.toPositiveInt(totalRaw, null);

    return {
      items: sourceItems,
      page: currentPage,
      totalPages,
      total,
    };
  }

  private computeHasMore(pageResult: {
    items: any[];
    page: number;
    totalPages: number | null;
    total: number | null
  }): boolean {
    if (!this.canPaginate()) return false;

    if (typeof pageResult.totalPages === 'number' && pageResult.totalPages > 0) {
      return pageResult.page < pageResult.totalPages;
    }

    if (typeof pageResult.total === 'number' && pageResult.total >= 0) {
      return this.internalData().length < pageResult.total;
    }

    const pageSize = Math.max(1, Number(this.pageSize() ?? 20));
    return Array.isArray(pageResult.items) && pageResult.items.length >= pageSize;
  }

  private uniqueByValueField(items: any[]): any[] {
    const vf = this.valueField();
    const seen = new Set<string>();
    const out: any[] = [];

    for (const item of items) {
      const key = String(item?.[vf] ?? '');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }

    return out;
  }

  private extractFirstByValue(items: any[], token: string): any | null {
    if (!Array.isArray(items) || items.length === 0) return null;
    const vf = this.valueField();
    return items.find((item) => {
      const v = item?.[vf];
      return v != null && String(v) === String(token);
    }) ?? items[0] ?? null;
  }

  private toPositiveInt(value: any, fallback: number | null): number | null {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return Math.floor(n);
  }

  private hasValueField(obj: any): boolean {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    const vf = String(this.valueField() ?? '').trim();
    if (!vf) return false;
    return this.getByPath(obj, vf) != null;
  }

  // ===== Remote Search pipeline =====
  private setupRemoteSearchPipeline(): void {
    // só ativa se realmente estiver em remote mode
    if (!this.isRemoteMode()) {
      this.teardownRemoteSearchPipeline();
      return;
    }

    if (this.remoteSub) return; // já configurado

    this.remoteSub = this.remoteTerm$
      .pipe(
        debounceTime(Math.max(0, Number(this.remoteSearchDebounce() ?? 0))),
        distinctUntilChanged(),
        rxFilter((term) => {
          const min = Math.max(1, Number(this.remoteSearchMinChars() ?? 1));
          return (term ?? '').trim().length >= min;
        }),
        switchMap((term) => {
          const ep = (this.endpoint() ?? '').toString().trim();
          if (!ep) {
            this.resetPaginationState();
            return of({items: [] as any[], page: 1, totalPages: null as number | null, total: null as number | null});
          }

          this.lastRemoteTerm = term;
          this.currentPage.set(1);
          this.isLoadingMore.set(false);
          this.isLoading.set(true);

          return this.fetchEndpointPage(ep, {
            term,
            page: 1,
          }).pipe(
            catchError((err) => {
              console.error('[SelectBox] Erro no remote search', err);
              return of({items: [] as any[], page: 1, totalPages: null as number | null, total: null as number | null});
            }),
            finalize(() => this.isLoading.set(false))
          );
        })
      )
      .subscribe((res) => {
        this.internalData.set(res.items);
        this.currentPage.set(res.page);
        this.totalPages.set(res.totalPages);
        this.totalItems.set(res.total);
        this.hasMore.set(this.computeHasMore(res));
      });
  }

  private teardownRemoteSearchPipeline(): void {
    if (this.remoteSub) {
      this.remoteSub.unsubscribe();
      this.remoteSub = null;
    }
  }

  private fetchEndpointPage(
    endpoint: string,
    opts: { term?: string; page: number }
  ) {
    const {term = '', page} = opts;
    const url = this.resolveEndpointUrl(endpoint);

    const headers = this.resolveRequestHeaders();
    const searchParam = String(this.remoteSearchParam() ?? 'q').trim() || 'q';
    const pageParam = String(this.pageParam() ?? 'page').trim() || 'page';
    const limitParam = String(this.limitParam() ?? 'limit').trim() || 'limit';
    const pageSize = Math.max(1, Number(this.pageSize() ?? 20));
    const hasTerm = !!term;

    if (this.method() === 'POST') {
      const body: Record<string, any> = {
        ...(this.requestBody() ?? {}),
        ...(this.endpointParams() ?? {}),
      };
      if (hasTerm) body[searchParam] = term;
      if (this.canPaginate()) {
        body[pageParam] = page;
        body[limitParam] = pageSize;
      }
      return this.http.post<any>(url, body, {headers}).pipe(
        take(1),
        switchMap((res) => of(this.normalizeEndpointResponse(res, page)))
      );
    }

    let params = new HttpParams();
    const extraParams = this.endpointParams() ?? {};
    Object.entries(extraParams).forEach(([key, value]) => {
      if (value == null) return;
      params = params.set(key, String(value));
    });
    if (hasTerm) params = params.set(searchParam, term);
    if (this.canPaginate()) {
      params = params.set(pageParam, String(page));
      params = params.set(limitParam, String(pageSize));
    }

    return this.http.get<any>(url, {headers, params}).pipe(
      take(1),
      switchMap((res) => of(this.normalizeEndpointResponse(res, page)))
    );
  }

  private fetchDefaultItemByValue(endpoint: string, token: string, paramName: string) {
    const url = this.resolveEndpointUrl(endpoint);
    const headers = this.resolveRequestHeaders();
    const pageParam = String(this.pageParam() ?? 'page').trim() || 'page';
    const limitParam = String(this.limitParam() ?? 'limit').trim() || 'limit';

    if (this.method() === 'POST') {
      const body: Record<string, any> = {
        ...(this.requestBody() ?? {}),
        ...(this.endpointParams() ?? {}),
        [paramName]: token,
      };
      if (this.canPaginate()) {
        body[pageParam] = 1;
        body[limitParam] = 1;
      }

      return this.http.post<any>(url, body, {headers}).pipe(
        take(1),
        switchMap((res) => of(this.extractFirstByValue(this.normalizeEndpointResponse(res, 1).items, token)))
      );
    }

    let params = new HttpParams();
    const extraParams = this.endpointParams() ?? {};
    Object.entries(extraParams).forEach(([key, value]) => {
      if (value == null) return;
      params = params.set(key, String(value));
    });
    params = params.set(paramName, token);
    if (this.canPaginate()) {
      params = params.set(pageParam, '1').set(limitParam, '1');
    }

    return this.http.get<any>(url, {headers, params}).pipe(
      take(1),
      switchMap((res) => of(this.extractFirstByValue(this.normalizeEndpointResponse(res, 1).items, token)))
    );
  }

  private loadEndpointPage(endpoint: string, opts: { page: number; append: boolean; term?: string }): void {
    const {page, append, term = this.lastRemoteTerm} = opts;
    const initialLoad = !append;
    this.isLoading.set(initialLoad);
    this.isLoadingMore.set(!initialLoad);

    this.fetchEndpointPage(endpoint, {page, term})
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
          this.isLoadingMore.set(false);
        })
      )
      .subscribe({
        next: (res) => {
          const nextItems = res.items;
          if (append) {
            const merged = [...this.internalData(), ...nextItems];
            this.internalData.set(this.uniqueByValueField(merged));
          } else {
            this.internalData.set(nextItems);
          }
          this.currentPage.set(res.page);
          this.totalPages.set(res.totalPages);
          this.totalItems.set(res.total);
          this.hasMore.set(this.computeHasMore(res));
        },
        error: (err) => {
          console.error('[SelectBox] Erro ao carregar página do endpoint', err);
          if (!append) this.internalData.set([]);
        },
      });
  }

  // ===== Value mapping =====
  private applyTokenAsValue(token: string | null): void {
    const items = this.internalData();
    const vf = this.valueField();

    // Log para depuração se necessário (opcional)
    // console.log(`[SelectBox] applyTokenAsValue token=${token} itemsCount=${items.length}`);

    const selectedItem = token == null
      ? null
      : items.find((i) => {
      const itemVal = i?.[vf];
      return itemVal != null && String(itemVal) === String(token);
    }) ?? null;

    let nextValue: any;

    if (token == null) {
      nextValue = null;
    } else if (this.storeObject()) {
      // ✅ fallback para o token se o objeto ainda não estiver disponível no internalData
      nextValue = selectedItem ?? token;
    } else {
      // Tenta manter o tipo original (number/string) se o item for encontrado
      const itemVal = selectedItem?.[vf];
      if (itemVal != null) {
        nextValue = itemVal;
      } else {
        // Se não encontrou o item, preserva o token textual para evitar perda de formato
        // (ex.: códigos com zero à esquerda como "0168").
        nextValue = token;
      }
    }

    this.value.set(nextValue);
    this.onChange(nextValue);
    this.markAsTouched();
    this.validationTick.update((v) => v + 1);
    this.selectedItemChange.emit(selectedItem);
  }

  private applyMultipleTokensAsValue(tokens: string[]): void {
    const items = this.internalData();
    const vf = this.valueField();

    const selectedItems = tokens
      .map((token) => items.find((i) => {
        const itemVal = i?.[vf];
        return itemVal != null && String(itemVal) === String(token);
      }))
      .filter(Boolean);

    let nextValue: any[];
    if (this.storeObject()) {
      nextValue = selectedItems as any[];
    } else {
      nextValue = selectedItems.map((item) => (item as any)?.[vf]);
    }

    this.value.set(nextValue);
    this.onChange(nextValue);
    this.markAsTouched();
    this.validationTick.update((v) => v + 1);
    this.selectedItemChange.emit(selectedItems);
  }

  private getValueToken(): string | null {
    const raw = this.value();
    if (raw == null || raw === '' || raw === '-') return null;

    if (Array.isArray(raw)) return null; // Não suportado para token único

    if (typeof raw === 'object') {
      const vf = this.valueField();
      const v = (raw as any)?.[vf] ?? (raw as any)?.value ?? (raw as any)?.id ?? (raw as any)?.guid;
      return v == null || v === '' ? null : String(v);
    }

    return String(raw);
  }

  isDisabled(): boolean {
    return this.disabled() || this.cvaDisabled();
  }

  private getControl(): AbstractControl | null {
    return this.ngControl?.control ?? null;
  }

  private markAsTouched(): void {
    if (!this.touched) {
      this.touched = true;
      this.onTouched();
    }

    this.getControl()?.markAsTouched();
    this.validationTick.update((v) => v + 1);
  }

  private resolveCustomError(field: string, errors: any): string | null {
    if (!errors) return null;

    const map = this.errorMap();
    for (const key of Object.keys(errors)) {
      const custom = map?.[key];
      if (!custom) continue;

      const value = errors[key];
      if (typeof custom === 'function') return custom(field, value);
      return custom;
    }

    return null;
  }

  // ===== Endpoint (modo normal: carrega tudo) =====
  private loadFromEndpoint(endpoint: string): void {
    const url = this.resolveEndpointUrl(endpoint);
    this.isLoading.set(true);
    this.isLoadingMore.set(false);

    const headers = this.resolveRequestHeaders();
    const extraParams = this.endpointParams() ?? {};

    const req$ =
      this.method() === 'POST'
        ? this.http.post<any>(url, {...(this.requestBody() ?? {}), ...extraParams}, {headers})
        : this.http.get<any>(url, {
          headers,
          params: Object.entries(extraParams).reduce((acc, [key, value]) => {
            if (value == null) return acc;
            return acc.set(key, String(value));
          }, new HttpParams()),
        });

    req$
      .pipe(
        take(1),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe({
        next: (res) => {
          const normalized = this.normalizeEndpointResponse(res, 1);
          this.internalData.set(normalized.items);
          this.currentPage.set(normalized.page);
          this.totalPages.set(normalized.totalPages);
          this.totalItems.set(normalized.total);
          this.hasMore.set(this.computeHasMore(normalized));
        },
        error: (err) => {
          console.error('[SelectBox] Erro ao carregar endpoint', err);
          this.internalData.set([]);
          this.resetPaginationState();
        },
      });
  }

  private resolveEndpointUrl(endpoint: string): string {
    const normalized = endpoint.trim();
    if (/^https?:\/\//i.test(normalized)) return normalized;

    const base = (this.apiBase ?? '').toString().replace(/\/+$/, '');
    if (!base) return normalized.startsWith('/') ? normalized : `/${normalized}`;

    if (normalized.startsWith('/')) return `${base}${normalized}`;
    return `${base}/${normalized}`;
  }

  private getJQuery(): any | null {
    const g: any = globalThis as any;
    return g?.jQuery ?? g?.$ ?? null;
  }

  private resolveRequestHeaders(): HttpHeaders | undefined {
    const merged = {
      ...(this.requestHeaders() ?? {}),
      ...(this.headers() ?? {}),
    };
    const entries = Object.entries(merged).filter(([k, v]) => !!k && v != null && String(v).trim() !== '');
    if (!entries.length) return undefined;
    return new HttpHeaders(Object.fromEntries(entries));
  }

  private normalizeCssSize(value: string | number | null): string | number {
    if (value == null) return '';
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed ? trimmed : '';
    }
    return value;
  }

  private normalizeDropdownPosition(value: DropdownPosition | string | null | undefined): DropdownPosition {
    const raw = (value ?? 'auto').toString().trim().toLowerCase();
    if (raw === 'top') return 'top';
    if (raw === 'bottom') return 'bottom';
    return 'auto';
  }

  private schedulePanelPlacementUpdate(): void {
    if (!this.isBrowser) return;
    requestAnimationFrame(() => {
      if (!this.open()) return;
      this.updatePanelPlacement();
    });
  }

  private updatePanelPlacement(): void {
    if (!this.isBrowser) return;
    const trigger = this.trigger()?.nativeElement;
    const panel = this.panelEl()?.nativeElement;
    if (!trigger || !panel) return;

    const panelRect = panel.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();

    if (!panelRect.height || panelRect.height <= 1) {
      this.schedulePanelPlacementUpdate();
      return;
    }

    const placedTop = panelRect.bottom <= triggerRect.top + 1;
    const placedBottom = panelRect.top >= triggerRect.bottom - 1;
    if (placedTop) {
      this.panelPlacement.set('top');
      return;
    }
    if (placedBottom) {
      this.panelPlacement.set('bottom');
      return;
    }

    const spaceBelow = window.innerHeight - triggerRect.bottom;
    const spaceAbove = triggerRect.top;
    const shouldTop = spaceBelow < panelRect.height && spaceAbove > spaceBelow;
    this.panelPlacement.set(shouldTop ? 'top' : 'bottom');
  }

  private applyDefaultValueIfNeeded(): void {
    if (this.value() != null) return;
    const rawDefault = this.defaultValue();
    if (rawDefault == null || rawDefault === '') return;

    // Se tiver defaultValueField, tentamos buscar no data atual
    const dvf = this.defaultValueField();
    if (dvf) {
      const found = this.internalData().find(it => this.equalsLoose(this.getByPath(it, dvf), rawDefault));
      if (found) {
        const val = this.getByPath(found, this.valueField());
        if (val != null) {
          this.applyTokenAsValue(String(val));
          return;
        }
      }
      // Se não encontrou agora, o efeito cuidará disso quando os dados chegarem
      return;
    }

    // Se o defaultValue for fornecido e for do tipo primitivo que esperamos no valueField,
    // garantimos que ele seja processado pelo applyTokenAsValue para manter consistência de tipo.
    if (typeof rawDefault === 'string' || typeof rawDefault === 'number') {
      this.applyTokenAsValue(String(rawDefault));
    } else {
      // IMPORTANT: para forms refletirem o default
      this.value.set(rawDefault);
      this.onChange(rawDefault);
    }
  }

  // Parse template string like "{nome} - ({modality.name})"
  private parseTemplate(template: string, item: any): string {
    if (!item || typeof item !== 'object') return '';
    return template.replace(/\{([^}]+)\}/g, (_match, fieldName) => {
      const value = this.getByPath(item, String(fieldName).trim());
      return value != null ? String(value) : '';
    });
  }
}

function normalizeText(v: string): string {
  return (v ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}


