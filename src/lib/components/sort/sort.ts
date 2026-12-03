import {
  booleanAttribute, effect, input, model, output,
  Directive,
  Inject,
  InjectionToken,
  OnDestroy,
  OnInit,
  Optional,
} from "@angular/core";
import {Observable, ReplaySubject, Subject} from "rxjs";
import {getSortDuplicateSortableIdError, getSortInvalidDirectionError} from "./sort-erros";

export type SortDirection = 'asc' | 'desc' | '';
export type SortHeaderArrowPosition = 'before' | 'after';

export interface NySortable {
  id: string;
  start: SortDirection;
  disableClear: boolean;
}

export interface NSort {
  active: string;
  direction: SortDirection;
}

export interface NySortDefaultOptions {
  disableClear?: boolean;
  arrowPosition?: SortHeaderArrowPosition;
}

export const NY_SORT_DEFAULT_OPTIONS = new InjectionToken<NySortDefaultOptions>('NY_SORT_DEFAULT_OPTIONS');

@Directive({
  selector: '[algSort]',
  exportAs: 'algSort',
  host: {
    'class': 'alg-sort',
  }
})
export class NySort implements OnDestroy, OnInit {

  private _initializedStream = new ReplaySubject<void>(1);
  sortables = new Map<string, NySortable>();
  readonly _stateChanges = new Subject<void>();
  readonly _sortChanges = new Subject<NSort>();
  readonly active = model<string | undefined>(undefined, {alias: 'algSortActive'});
  readonly start = input<SortDirection>('asc', {alias: 'algSortStart'});
  readonly direction = model<SortDirection>('', {alias: 'algSortDirection'});
  readonly disableClear = input(false, {alias: 'algSortDisableClear', transform: booleanAttribute});
  readonly disabled = input(false, {alias: 'algSortDisabled', transform: booleanAttribute});
  /** Event emitted when the user changes either the active sort or sort direction. */
  readonly sortChange = output<NSort>({alias: 'algSortChange'});

  initialized: Observable<void> = this._initializedStream;

  constructor(@Optional() @Inject(NY_SORT_DEFAULT_OPTIONS) private _defaultOptions?: NySortDefaultOptions) {
    effect(() => {
      this.active();
      this.direction();
      this.start();
      this.disabled();
      this.disableClear();
      this._stateChanges.next();
    });
  }

  register(sortable: NySortable) {
    if (this.sortables.has(sortable.id)) {
      throw getSortDuplicateSortableIdError(sortable.id);
    }
    this.sortables.set(sortable.id, sortable);
  }

  deregister(sortable: NySortable) {
    this.sortables.delete(sortable.id);
  }

  sort(sortable: NySortable) {
    if (this.active() !== sortable.id) {
      this.active.set(sortable.id);
      this.direction.set(sortable.start ? sortable.start : this.start());
    } else {
      this.direction.set(this.getNextSortDirection(sortable));
    }
    const event = {active: this.active() ?? '', direction: this.direction()};
    this.sortChange.emit(event);
    this._sortChanges.next(event);
  }

  getNextSortDirection(sortable: NySortable) {
    if (!sortable) {
      return '';
    }
    const disableClear = sortable?.disableClear ?? (this.disableClear() || !!this._defaultOptions?.disableClear);
    let sortDirectionCycle = getSortDirectionCycle(sortable.start || this.start(), disableClear);
    let nextDirectionIndex = sortDirectionCycle.indexOf(this.direction()) + 1;
    if (nextDirectionIndex >= sortDirectionCycle.length) {
      nextDirectionIndex = 0;
    }
    return sortDirectionCycle[nextDirectionIndex];
  }

  ngOnInit() {
    this._initializedStream.next();
  }

  ngOnDestroy() {
    this._stateChanges.complete();
    this._sortChanges.complete();
  }
}

function getSortDirectionCycle(start: SortDirection | string, disableClear: boolean): SortDirection[] {
  let sortOrder: SortDirection[] = ['asc', 'desc'];
  if (start == 'desc') {
    sortOrder.reverse();
  }
  if (!disableClear) {
    sortOrder.push('');
  }
  return sortOrder;
}
