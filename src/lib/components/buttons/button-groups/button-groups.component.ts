import {Component, computed, input} from '@angular/core';

export type ButtonGroupSize = 'xs' | 'sm' | 'lg' | undefined;

@Component({
  selector: 'alg-button-groups',
  imports: [],
  templateUrl: './button-groups.component.html',
  styleUrl: './button-groups.component.css',

  host: {
    '[class]': 'btnGroupClass()'
  },
})
export class ButtonGroupsComponent {
  class = input('');

  size = input<ButtonGroupSize>()

  btnGroupClass = computed(() => {
    const classes = [];
    classes.push(`btn-group`);
    if (this.size()) classes.push(`btn-group-${this.size()}`);
    if (this.class()) classes.push(this.class());
    return classes.join(' ');
  });
}
