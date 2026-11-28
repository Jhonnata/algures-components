import {Component} from '@angular/core';

@Component({
  selector: 'alg-scroll-to-top',
  imports: [],
  template: `
    <div class="scroll-container">
      <span class="scroll-page ratio ratio-1x1" aria-label="Scroll button" (click)="scrollTop()"></span>
    </div>`
})
export class ScrollToTopComponent {

  scrollTop() {
    window.scrollTo({top: 0, behavior: 'smooth'});
  }
}
