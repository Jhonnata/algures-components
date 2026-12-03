import {
    NY_SORT_DEFAULT_OPTIONS,
    NySort,
    NySortable,
    NySortDefaultOptions,
    SortDirection,
    SortHeaderArrowPosition
} from "./sort";
import {
  AfterViewInit, booleanAttribute, effect,
  ChangeDetectionStrategy, ChangeDetectorRef,
  Component, ElementRef, Inject,
  input,
  OnDestroy,
  OnInit, Optional,
  ViewEncapsulation
} from "@angular/core";
import {merge, Subscription} from "rxjs";
import {SortHeaderIntl} from "./sort-header-intl";
import {AriaDescriber, FocusMonitor} from "@angular/cdk/a11y";
import {ENTER, SPACE} from "@angular/cdk/keycodes";
import {algSortAnimations} from "./sort-animations";

export type ArrowViewState = SortDirection | 'hint' | 'active';

export interface ArrowViewStateTransition {
    fromState: ArrowViewState | unknown;
    toState: ArrowViewState | unknown;
}

interface SortHeaderColumnDef {
    name: string;
}

@Component({
    selector: '[alg-sort-header]',
    exportAs: 'algSortHeader',
    templateUrl: './sort-header.html',
    styleUrls: ['./sort-header.css'],
    host: {
        'class': 'alg-sort-header',
        '(click)': '_handleClick()',
        // @ts-ignore
        '(keydown)': '_handleKeydown($event)',
        '(mouseenter)': '_setIndicatorHintVisible(true)',
        '(mouseleave)': '_setIndicatorHintVisible(false)',
        '[attr.aria-sort]': '_getAriaSortAttribute()',
        '[class.alg-sort-header-disabled]': '_isDisabled()',
    },
    encapsulation: ViewEncapsulation.None,
    changeDetection: ChangeDetectionStrategy.OnPush,
    animations: [
        algSortAnimations.indicator,
        algSortAnimations.leftPointer,
        algSortAnimations.rightPointer,
        algSortAnimations.arrowOpacity,
        algSortAnimations.arrowPosition,
        algSortAnimations.allowChildren,
    ]
})
export class SortHeader  implements NySortable, OnDestroy, OnInit, AfterViewInit {

    private _rerenderSubscription?: Subscription;
    private _sortButton?: HTMLElement;
    _showIndicatorHint: boolean = false;
    // @ts-ignore
    _viewState: any = {};
    _arrowDirection: string | undefined = '';
    _disableViewStateAnimation = false;

    readonly idInput = input('', {alias: 'alg-sort-header'});
    readonly arrowPositionInput = input<SortHeaderArrowPosition | undefined>(undefined, {alias: 'arrowPosition'});
    readonly startInput = input<SortDirection>('asc', {alias: 'start'});
    readonly sortActionDescription = input('Sort');
    readonly disableClearInput = input(false, {alias: 'disableClear', transform: booleanAttribute});
    readonly disabled = input(false, {transform: booleanAttribute});
    private defaultArrowPosition?: SortHeaderArrowPosition;

    get id(): string {
        return this.idInput() || this._columnDef?.name || '';
    }

    get arrowPosition(): SortHeaderArrowPosition {
        return this.arrowPositionInput() ?? this.defaultArrowPosition ?? 'after';
    }

    get start(): SortDirection {
        return this.startInput();
    }

    get disableClear(): boolean {
        return this.disableClearInput();
    }

    private lastSortActionDescription = '';

    constructor(
        public _intl: SortHeaderIntl,
        private _changeDetectorRef: ChangeDetectorRef,
        @Optional() public _sort: NySort,
        @Inject('NY_SORT_HEADER_COLUMN_DEF')
        @Optional()
        public _columnDef: SortHeaderColumnDef,
        private _focusMonitor: FocusMonitor,
        private _elementRef: ElementRef<HTMLElement>,
        @Optional() private _ariaDescriber?: AriaDescriber | null,
        @Optional()
        @Inject(NY_SORT_DEFAULT_OPTIONS)
            defaultOptions?: NySortDefaultOptions,
    ) {

        if (defaultOptions?.arrowPosition) {
            this.defaultArrowPosition = defaultOptions.arrowPosition;
        }
        this._handleStateChanges();
        effect(() => this._updateSortActionDescription(this.sortActionDescription()));
    }


    ngOnInit() {
        this._updateArrowDirection();

        // @ts-ignore
        this._setAnimationTransitionState({toState: this._isSorted() ? 'active' : this._arrowDirection});
        this._sort.register(this);
        this._sortButton = this._elementRef.nativeElement.querySelector('.alg-sort-header-container')!;
        this._updateSortActionDescription(this.sortActionDescription());
    }

    ngAfterViewInit() {
        this._focusMonitor.monitor(this._elementRef, true).subscribe(origin => {
            const newState = !!origin;
            if (newState !== this._showIndicatorHint) {
                this._setIndicatorHintVisible(newState);
                this._changeDetectorRef.markForCheck();
            }
        });
    }

    ngOnDestroy() {
        this._focusMonitor.stopMonitoring(this._elementRef);
        this._sort.deregister(this);
        this._rerenderSubscription?.unsubscribe();
    }

    _setIndicatorHintVisible(visible: boolean) {
        if (this._isDisabled() && visible) {
            return;
        }
        this._showIndicatorHint = visible;
        if (!this._isSorted()) {
            this._updateArrowDirection();
            if (this._showIndicatorHint) {
                this._setAnimationTransitionState({fromState: this._arrowDirection, toState: 'hint'});
            } else {
                this._setAnimationTransitionState({fromState: 'hint', toState: this._arrowDirection});
            }
        }
    }

    _setAnimationTransitionState(viewState: ArrowViewStateTransition) {
        this._viewState = viewState || {};
        if (this._disableViewStateAnimation) {
            this._viewState = {toState: viewState.toState};
        }
    }

    _toggleOnInteraction() {
        this._sort.sort(this);
        if (this._viewState.toState === 'hint' || this._viewState.toState === 'active') {
            this._disableViewStateAnimation = true;
        }
    }

    _handleClick() {
        if (!this._isDisabled()) {
            this._sort.sort(this);
        }
    }

    _handleKeydown(event: KeyboardEvent) {
        if (!this._isDisabled() && (event.keyCode === SPACE || event.keyCode === ENTER)) {
            event.preventDefault();
            this._toggleOnInteraction();
        }
    }

    _isSorted() {
        return (
            this._sort.active() == this.id &&
            (this._sort.direction() === 'asc' || this._sort.direction() === 'desc')
        );
    }

    /** Returns the animation state for the arrow direction (indicator and pointers). */
    _getArrowDirectionState() {
        return `${this._isSorted() ? 'active-' : ''}${this._arrowDirection}`;
    }

    /** Returns the arrow position state (opacity, translation). */
    _getArrowViewState() {
        const fromState = this._viewState.fromState;
        return (fromState ? `${fromState}-to-` : '') + this._viewState.toState;
    }


    _updateArrowDirection() {
        this._arrowDirection = this._isSorted() ? this._sort.direction() : this.start || this._sort.start();
    }

    _isDisabled() {
        return this._sort.disabled() || this.disabled();
    }

    _getAriaSortAttribute() {
        if (!this._isSorted()) {
            return 'none';
        }

        return this._sort.direction() == 'asc' ? 'ascending' : 'descending';
    }

    /** Whether the arrow inside the sort header should be rendered. */
    _renderArrow() {
        return !this._isDisabled() || this._isSorted();
    }

    private _updateSortActionDescription(newDescription: string) {
        if (newDescription === this.lastSortActionDescription) return;

        if (this._sortButton) {
            this._ariaDescriber?.removeDescription(this._sortButton, this.lastSortActionDescription);
            this._ariaDescriber?.describe(this._sortButton, newDescription);
        }

        this.lastSortActionDescription = newDescription;
    }

    /** Handles changes in the sorting state. */
    private _handleStateChanges() {
        this._rerenderSubscription = merge(
            this._sort._sortChanges,
            this._sort._stateChanges,
            this._intl.changes,
        ).subscribe(() => {
            if (this._isSorted()) {
                this._updateArrowDirection();

                // Do not show the animation if the header was already shown in the right position.
                if (this._viewState.toState === 'hint' || this._viewState.toState === 'active') {
                    this._disableViewStateAnimation = true;
                }

                this._setAnimationTransitionState({fromState: this._arrowDirection, toState: 'active'});
                this._showIndicatorHint = false;
            }

            // If this header was recently active and now no longer sorted, animate away the arrow.
            if (!this._isSorted() && this._viewState && this._viewState.toState === 'active') {
                this._disableViewStateAnimation = false;
                this._setAnimationTransitionState({fromState: 'active', toState: this._arrowDirection});
            }

            this._changeDetectorRef.markForCheck();
        });
    }
}
