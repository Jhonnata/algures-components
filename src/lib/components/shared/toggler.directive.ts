import {
  Directive,
  ElementRef,
  HostListener,
  inject,
  input,
  OnDestroy,
  OnInit,

} from '@angular/core';


export enum ToggleMode {
  FullScreen = "fullscreen",
  FullPage = "fullpage",
  Dismiss = "dismiss",
  Class = "class"
}

function convertToModes(v: string | ToggleMode): string | ToggleMode {
  if (Object.values(ToggleMode).includes(v as ToggleMode)) {
    return v as ToggleMode;
  }
  return ToggleMode.FullPage;
}

@Directive({
  selector: '[alg-toggler]'
})
export class TogglerDirective implements OnDestroy, OnInit {

  el = inject(ElementRef);
  private element: HTMLElement;
  private target?: HTMLElement;
  private toggleClass?: string | null;
  private status?: string;

  dataTarget = input('.card', {
    alias: "data-alg-target",
  });

  mode = input('fullscreen', {
    alias: "data-alg-toggler",
    transform: (v: string | ToggleMode) => convertToModes(v),
  });

  constructor() {
    this.element = this.el.nativeElement;

  }

  ngOnInit() {
    this.initializeToggler();
  }

  private initializeToggler(): void {
    this.target = (this.element.closest(this.dataTarget()) || document.querySelector(this.dataTarget())) as HTMLElement;
    this.status = this.updateStatus();
  }

  @HostListener('click', ['$event'])
  handleClick(event: Event): void {
    event.preventDefault();
    this.executeToggleAction();
    this.status = this.updateStatus();
    const isPressed = this.element.getAttribute('aria-pressed') === 'true';
    this.element.setAttribute('aria-pressed', isPressed ? 'false' : 'true');

  }

  private executeToggleAction(): void {
    switch (this.mode()) {
      case ToggleMode.FullScreen:
        this.toggleFullscreen();
        break;
      case ToggleMode.FullPage:
        this.toggleFullpage();
        break;
      case ToggleMode.Dismiss:
        this.dismissTarget();
        break;
      case ToggleMode.Class:
        this.toggleClassAction();
        break;
    }
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      this.target?.requestFullscreen?.().then(r => {
      });
    } else {
      document.exitFullscreen?.().then(r => {
      });
    }
  }

  private toggleFullpage(): void {
    this.target?.classList.toggle('content-full-page');
    document.body.classList.toggle('body-sc');
  }

  private dismissTarget(): void {
    this.target?.remove();
    this.target = undefined;
  }

  private toggleClassAction(): void {
    if (this.toggleClass) {
      this.target?.classList.toggle(this.toggleClass);
    }
  }

  private updateStatus(): string {
    switch (this.mode()) {
      case ToggleMode.FullScreen:
        return document.fullscreenElement ? 'fullscreen' : 'normal';
      case ToggleMode.FullPage:
        return this.target?.classList.contains('content-full-page') ? 'fullpage' : 'normal';
      case ToggleMode.Dismiss:
        return this.target ? 'normal' : 'dismissed';
      case ToggleMode.Class:
        return this.target?.classList.contains(<string>this.toggleClass) ? 'added' : 'removed';
      default:
        return 'unknown';
    }
  }

  ngOnDestroy(): void {
    // Cleanup para o modo FullScreen
    if (this.mode() === ToggleMode.FullScreen && document.fullscreenElement) {
      document.exitFullscreen().then(r => {
      });
    }
  }
}
