import {Component, computed, input} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ApiErrorView, isApiErrorView, normalizeApiError} from '../../utilities/api-error';

@Component({
  selector: 'alg-error-alert',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './error-alert.component.html'
})
export class ErrorAlertComponent {
  error = input<unknown>(null);
  fallbackMessage = input<string>('Erro ao processar a requisicao.');

  view = computed<ApiErrorView | null>(() => {
    const value = this.error();
    if (!value) return null;
    if (isApiErrorView(value)) return value;
    return normalizeApiError(value, this.fallbackMessage());
  });
}
