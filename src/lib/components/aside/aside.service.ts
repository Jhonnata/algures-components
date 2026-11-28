import {ComponentRef, inject, Injectable, InjectionToken, Injector} from '@angular/core';
import {BehaviorSubject, Observable, Subscription, combineLatest, of} from 'rxjs';
import {map} from 'rxjs/operators';
import {ComponentPortal, ComponentType, DomPortal, Portal, TemplatePortal} from '@angular/cdk/portal';
import {EAsideCustomSize} from './aside.types';

export const ASIDE_DATA = new InjectionToken<any>('ASIDE_DATA');

export type AsideTarget = 'main' | 'custom';

export enum EAsideCloseReason {
  close = 'close',
  closeById = 'closeById',
  closeByContentId = 'closeByContentId',
  closeAll = 'closeAll',
  replace = 'replace',
  destroy = 'destroy'
}

export interface AsideConfig {
  position?: string;
  align?: string;
  title?: string;
  /** Optional CSS class string applied by the host component. */
  className?: string;
  size?: EAsideCustomSize;
  target?: AsideTarget;
  local?: AsideTarget;
  stack?: boolean;
  id?: string | number;
  onBeforeClose?: (entry: AsideEntry, reason: EAsideCloseReason) => boolean | void;
  onAfterClose?: (entry: AsideEntry, reason: EAsideCloseReason) => void;

  [key: string]: any;
}

export interface AsideOpenData {
  inputs?: Record<string, any>;
  outputs?: Record<string, (value: any) => void>;
  injectorData?: any;
}

export interface AsideOpenConfig<T = any> extends AsideConfig {
  inputs?: Record<string, any>;
  outputs?: Record<string, (value: any) => void>;
  injectorData?: any;
  func?: (ref: ComponentRef<T>, local: AsideTarget) => void;
}

export interface AsideEntry {
  id: string;
  contentId?: string;
  component?: ComponentType<any>;
  portal: Portal<any>;
  inputs?: Record<string, any>;
  outputs?: Record<string, (value: any) => void>;
  config?: AsideConfig;
  target: AsideTarget;
  title: string;
  ref?: ComponentRef<any>;
  onAttach?: (ref: ComponentRef<any>, local: AsideTarget) => void;
}

const DEFAULT_TITLE = '';

@Injectable({
  providedIn: 'root'
})
export class AsideService {
  private readonly parentInjector = inject(Injector);
  private readonly entriesByTarget = new Map<AsideTarget, BehaviorSubject<AsideEntry[]>>();
  private readonly titlesByTarget = new Map<AsideTarget, BehaviorSubject<string>>();
  private readonly outputSubscriptions = new Map<string, Subscription[]>();
  private entryCounter = 0;

  readonly title = this.getTitleSubject('main');
  readonly customTitle = this.getTitleSubject('custom');

  entries$(target: AsideTarget = 'main'): Observable<AsideEntry[]> {
    return this.getEntriesSubject(target).asObservable();
  }

  isContentIdOpen(id: string | number, target?: AsideTarget): boolean {
    const contentId = this.normalizeContentId(id);
    if (!contentId) {
      return false;
    }
    if (target) {
      return this.getEntriesSubject(target).value.some(entry => entry.contentId === contentId);
    }
    return this.targets().some(key =>
      this.getEntriesSubject(key).value.some(entry => entry.contentId === contentId)
    );
  }

  isContentIdOpen$(id: string | number, target?: AsideTarget): Observable<boolean> {
    const contentId = this.normalizeContentId(id);
    if (!contentId) {
      return of(false);
    }
    if (target) {
      return this.entries$(target).pipe(map(entries => entries.some(entry => entry.contentId === contentId)));
    }
    return combineLatest(this.targets().map(key => this.entries$(key))).pipe(
      map(entriesByTarget => entriesByTarget.some(entries => entries.some(entry => entry.contentId === contentId)))
    );
  }

  isComponentOpen(component: ComponentType<any>, target?: AsideTarget): boolean {
    if (target) {
      return this.getEntriesSubject(target).value.some(entry => entry.component === component);
    }
    return this.targets().some(key =>
      this.getEntriesSubject(key).value.some(entry => entry.component === component)
    );
  }

  isComponentOpen$(component: ComponentType<any>, target?: AsideTarget): Observable<boolean> {
    if (target) {
      return this.entries$(target).pipe(map(entries => entries.some(entry => entry.component === component)));
    }
    return combineLatest(this.targets().map(key => this.entries$(key))).pipe(
      map(entriesByTarget => entriesByTarget.some(entries => entries.some(entry => entry.component === component)))
    );
  }

  getTitle(target: AsideTarget = 'main'): string {
    return this.getTitleSubject(target).value;
  }

  getActiveConfig(target: AsideTarget = 'main'): AsideConfig | undefined {
    const entries = this.getEntriesSubject(target).value;
    return entries[entries.length - 1]?.config;
  }

  setTitle(value: string, target: AsideTarget = 'main'): void {
    const normalized = this.normalizeTitle(value);
    this.getTitleSubject(target).next(normalized);
    const subject = this.getEntriesSubject(target);
    const entries = subject.value;
    if (entries.length) {
      entries[entries.length - 1].title = normalized;
      subject.next([...entries]);
    }
  }

  setPortal(
    portal: TemplatePortal | DomPortal | ComponentPortal<any>,
    config?: AsideConfig,
    inputs?: any,
    outputs?: any
  ): string {
    const target = this.resolveTarget(config);
    const contentId = this.normalizeContentId(config?.id);
    if (contentId) {
      const existing = this.findEntryByContentId(contentId, target);
      if (existing) {
        this.handleExistingEntry(existing, target, config);
        return existing.id;
      }
    }
    const entry: AsideEntry = {
      id: this.nextId(),
      contentId: contentId ?? undefined,
      component: portal instanceof ComponentPortal ? portal.component : undefined,
      portal,
      inputs,
      outputs,
      config,
      target,
      title: this.resolveTitle(config),
    };
    if (!this.addEntry(entry)) {
      return this.getActiveEntryId(target);
    }
    return entry.id;
  }

  open<T>(component: ComponentType<T>, config?: AsideOpenConfig<T>): string;
  open<T>(component: ComponentType<T>, data?: AsideOpenData, config?: AsideConfig): string;
  open<T>(
    component: ComponentType<T>,
    dataOrConfig?: AsideOpenData | AsideOpenConfig<T>,
    config?: AsideConfig
  ): string {
    const normalized = this.normalizeOpenArgs<T>(dataOrConfig, config);
    const contentId = this.normalizeContentId(normalized.config?.id);
    if (contentId) {
      const existing = this.findEntryByContentId(contentId, normalized.target);
      if (existing) {
        this.handleExistingEntry(existing, normalized.target, normalized.config);
        return existing.id;
      }
    }
    const entry: AsideEntry = {
      id: this.nextId(),
      contentId: contentId ?? undefined,
      component,
      portal: AsideService.componentPortal(component, normalized.injectorData ?? {}, this.parentInjector),
      inputs: normalized.inputs,
      outputs: normalized.outputs,
      config: normalized.config,
      target: normalized.target,
      title: normalized.title,
      onAttach: normalized.func,
    };
    if (!this.addEntry(entry)) {
      return this.getActiveEntryId(normalized.target);
    }
    return entry.id;
  }

  attach(entryId: string, ref: ComponentRef<any>, target: AsideTarget = 'main'): void {
    const entry = this.findEntry(entryId, target);
    if (!entry) {
      return;
    }

    entry.ref = ref;
    const refAny = ref as any;

    if (entry.inputs && typeof refAny.setInput === 'function') {
      Object.keys(entry.inputs).forEach(item => {
        if (item) {
          refAny.setInput(item, entry.inputs?.[item]);
        }
      });
    }

    if (entry.outputs && refAny.instance) {
      const subscriptions: Subscription[] = [];
      Object.keys(entry.outputs).forEach(item => {
        const handler = entry.outputs?.[item];
        const emitter = refAny.instance?.[item];
        if (handler && emitter?.subscribe) {
          subscriptions.push(emitter.subscribe((event: any) => handler(event)));
        }
      });
      this.outputSubscriptions.set(entryId, subscriptions);
    }

    if (entry.onAttach) {
      entry.onAttach(ref, target);
    }
  }

  close(target: AsideTarget = 'main'): void {
    this.closeTop(target, EAsideCloseReason.close);
  }

  closeById(id: string, target?: AsideTarget): void {
    if (target) {
      this.removeEntry(id, target, EAsideCloseReason.closeById);
      return;
    }
    for (const key of this.targets()) {
      const entry = this.findEntry(id, key);
      if (entry) {
        this.removeEntry(id, key, EAsideCloseReason.closeById);
        return;
      }
    }
  }

  closeByContentId(id: string | number, target?: AsideTarget): void {
    const contentId = this.normalizeContentId(id);
    if (!contentId) {
      return;
    }
    if (target) {
      const entry = this.findEntryByContentId(contentId, target);
      if (entry) {
        this.removeEntry(entry.id, target, EAsideCloseReason.closeByContentId);
      }
      return;
    }
    for (const key of this.targets()) {
      const entry = this.findEntryByContentId(contentId, key);
      if (entry) {
        this.removeEntry(entry.id, key, EAsideCloseReason.closeByContentId);
        return;
      }
    }
  }

  closeAll(target?: AsideTarget): void {
    if (target) {
      this.clearTarget(target, EAsideCloseReason.closeAll);
      return;
    }
    this.clearTarget('main', EAsideCloseReason.closeAll);
    this.clearTarget('custom', EAsideCloseReason.closeAll);
  }

  destroy(target?: AsideTarget): void {
    if (target) {
      this.clearTarget(target, EAsideCloseReason.destroy, true);
      return;
    }
    this.clearTarget('main', EAsideCloseReason.destroy, true);
    this.clearTarget('custom', EAsideCloseReason.destroy, true);
  }

  static componentPortal(component: ComponentType<any>, data: any = {}, parent?: Injector) {
    return new ComponentPortal(component, null,
      AsideService.createInjector(data, parent));
  }

  static createInjector(data: any, parent?: Injector): Injector {
    return Injector.create({
      providers: [{provide: ASIDE_DATA, useValue: data}],
      parent,
    });
  }

  private addEntry(entry: AsideEntry): boolean {
    const subject = this.getEntriesSubject(entry.target);
    if (!this.shouldStack(entry.config)) {
      const entries = subject.value;
      if (entries.length) {
        const ordered = [...entries].reverse();
        if (!this.canCloseEntries(ordered, EAsideCloseReason.replace)) {
          return false;
        }
        this.closeEntries(entries, entry.target, EAsideCloseReason.replace, true);
      }
      subject.next([entry]);
      this.syncTargetState(entry.target);
      return true;
    }
    subject.next([...subject.value, entry]);
    this.syncTargetState(entry.target);
    return true;
  }

  private findEntry(id: string, target: AsideTarget): AsideEntry | undefined {
    return this.getEntriesSubject(target).value.find(entry => entry.id === id);
  }

  private findEntryByContentId(contentId: string, target: AsideTarget): AsideEntry | undefined {
    return this.getEntriesSubject(target).value.find(entry => entry.contentId === contentId);
  }

  private handleExistingEntry(existing: AsideEntry, target: AsideTarget, config?: AsideConfig): void {
    if (this.shouldStack(config)) {
      this.focusEntry(existing.id, target);
      return;
    }
    this.keepOnlyEntry(existing.id, target, EAsideCloseReason.replace);
  }

  private focusEntry(id: string, target: AsideTarget): void {
    const subject = this.getEntriesSubject(target);
    const entries = [...subject.value];
    const index = entries.findIndex(entry => entry.id === id);
    if (index === -1) {
      return;
    }
    const [entry] = entries.splice(index, 1);
    entries.push(entry);
    subject.next(entries);
    this.syncTargetState(target);
  }

  private keepOnlyEntry(id: string, target: AsideTarget, reason: EAsideCloseReason): void {
    const subject = this.getEntriesSubject(target);
    const entries = [...subject.value];
    const entry = entries.find(item => item.id === id);
    if (!entry) {
      return;
    }
    const others = entries.filter(item => item.id !== id);
    if (others.length) {
      const ordered = [...others].reverse();
      if (!this.canCloseEntries(ordered, reason)) {
        this.focusEntry(id, target);
        return;
      }
      this.closeEntries(others, target, reason, true);
    }
    subject.next([entry]);
    this.syncTargetState(target);
  }

  private closeTop(target: AsideTarget, reason: EAsideCloseReason): void {
    const subject = this.getEntriesSubject(target);
    const entries = subject.value;
    if (!entries.length) {
      return;
    }
    const entry = entries[entries.length - 1];
    this.removeEntry(entry.id, target, reason);
  }

  private clearTarget(target: AsideTarget, reason: EAsideCloseReason, force = false): void {
    const subject = this.getEntriesSubject(target);
    const entries = subject.value;
    if (!entries.length) {
      return;
    }
    if (!force) {
      const ordered = [...entries].reverse();
      if (!this.canCloseEntries(ordered, reason)) {
        return;
      }
    }
    this.closeEntries(entries, target, reason, true);
  }

  private removeEntry(id: string, target: AsideTarget, reason: EAsideCloseReason, force = false): boolean {
    const subject = this.getEntriesSubject(target);
    const entries = subject.value;
    const index = entries.findIndex(item => item.id === id);
    if (index === -1) {
      return false;
    }
    const entry = entries[index];
    if (!this.canCloseEntry(entry, reason, force)) {
      return false;
    }
    const nextEntries = [...entries.slice(0, index), ...entries.slice(index + 1)];
    this.detachEntry(entry);
    subject.next(nextEntries);
    this.syncTargetState(target);
    this.runAfterClose(entry, reason);
    return true;
  }

  private syncTargetState(target: AsideTarget): void {
    const subject = this.getEntriesSubject(target);
    const entries = subject.value;
    const active = entries[entries.length - 1];
    this.getTitleSubject(target).next(active?.title ?? DEFAULT_TITLE);
  }

  private normalizeContentId(value: string | number | null | undefined): string | null {
    if (value == null) {
      return null;
    }
    const normalized = String(value).trim();
    return normalized.length ? normalized : null;
  }

  private normalizeTitle(value: string | null | undefined): string {
    return String(value ?? '').trim();
  }

  private resolveTarget(config?: AsideConfig): AsideTarget {
    return config?.target ?? config?.local ?? 'main';
  }

  private resolveTitle(config?: AsideConfig): string {
    if (config && Object.prototype.hasOwnProperty.call(config, 'title')) {
      return this.normalizeTitle(config.title);
    }
    return DEFAULT_TITLE;
  }

  private getActiveEntryId(target: AsideTarget): string {
    const entries = this.getEntriesSubject(target).value;
    return entries.length ? entries[entries.length - 1].id : '';
  }

  private getEntriesSubject(target: AsideTarget): BehaviorSubject<AsideEntry[]> {
    const existing = this.entriesByTarget.get(target);
    if (existing) {
      return existing;
    }
    const created = new BehaviorSubject<AsideEntry[]>([]);
    this.entriesByTarget.set(target, created);
    return created;
  }

  private getTitleSubject(target: AsideTarget): BehaviorSubject<string> {
    const existing = this.titlesByTarget.get(target);
    if (existing) {
      return existing;
    }
    const created = new BehaviorSubject<string>(DEFAULT_TITLE);
    this.titlesByTarget.set(target, created);
    return created;
  }

  private nextId(): string {
    this.entryCounter += 1;
    return `aside_${this.entryCounter}`;
  }

  private targets(): AsideTarget[] {
    return ['main', 'custom'];
  }

  private shouldStack(config?: AsideConfig): boolean {
    if (typeof config?.stack === 'boolean') {
      return config.stack;
    }
    return true;
  }

  private canCloseEntry(entry: AsideEntry, reason: EAsideCloseReason, force = false): boolean {
    if (force) {
      return true;
    }
    const hook = entry.config?.onBeforeClose;
    if (!hook) {
      return true;
    }
    try {
      return hook(entry, reason) !== false;
    } catch (error) {
      console.error('[AsideService] onBeforeClose error', error);
      return false;
    }
  }

  private canCloseEntries(entries: AsideEntry[], reason: EAsideCloseReason): boolean {
    for (const entry of entries) {
      if (!this.canCloseEntry(entry, reason)) {
        return false;
      }
    }
    return true;
  }

  private closeEntries(entries: AsideEntry[], target: AsideTarget, reason: EAsideCloseReason, force: boolean): void {
    const ordered = [...entries].reverse();
    ordered.forEach(entry => {
      this.removeEntry(entry.id, target, reason, force);
    });
  }

  private detachEntry(entry: AsideEntry): void {
    this.outputSubscriptions.get(entry.id)?.forEach(subscription => subscription.unsubscribe());
    this.outputSubscriptions.delete(entry.id);
    if (entry.portal?.isAttached) {
      entry.portal.detach();
    }
  }

  private runAfterClose(entry: AsideEntry, reason: EAsideCloseReason): void {
    const hook = entry.config?.onAfterClose;
    if (!hook) {
      return;
    }
    try {
      hook(entry, reason);
    } catch (error) {
      console.error('[AsideService] onAfterClose error', error);
    }
  }

  private normalizeOpenArgs<T>(
    dataOrConfig?: AsideOpenData | AsideOpenConfig<T>,
    config?: AsideConfig
  ): {
    config?: AsideConfig;
    inputs?: Record<string, any>;
    outputs?: Record<string, (value: any) => void>;
    injectorData?: any;
    func?: (ref: ComponentRef<any>, local: AsideTarget) => void;
    target: AsideTarget;
    title: string;
  } {
    const openConfig = (config ?? (dataOrConfig as AsideOpenConfig<T> | undefined)) ?? {};
    const data = config
      ? (dataOrConfig as AsideOpenData | undefined)
      : (dataOrConfig as AsideOpenData | undefined);
    const typedConfig = openConfig as AsideOpenConfig<T>;
    const inputs = (data?.inputs ?? typedConfig.inputs) as Record<string, any> | undefined;
    const outputs = (data?.outputs ?? typedConfig.outputs) as
      | Record<string, (value: any) => void>
      | undefined;
    const injectorData = data?.injectorData ?? typedConfig.injectorData;
    const func = typedConfig.func as ((ref: ComponentRef<any>, local: AsideTarget) => void) | undefined;
    const target = this.resolveTarget(openConfig as AsideConfig);
    const title = this.resolveTitle(openConfig as AsideConfig);
    return {
      config: openConfig as AsideConfig,
      inputs,
      outputs,
      injectorData,
      func,
      target,
      title
    };
  }
}
