import {
  AfterContentInit, booleanAttribute,
  Component, computed,
  ContentChild, ContentChildren,
  Directive,
  input,
  QueryList,
  TemplateRef
} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {RouterLink} from '@angular/router';

export interface IListGroupIcon {
  icon: string;
  iconClass?: string;
  fs?: string;
}

export interface IListGroupBadge {
  text: string;
  classList?: string;
  color?: string;
}

export interface IListGroupItem {
  item: string;
  text?: string;
  routeLink?: any;
  classList?: string;
  icon?: IListGroupIcon;
  badge?: IListGroupBadge;
}

@Directive({
  selector: 'alg-list-group-item, [alg-list-group-item]',
  standalone: true,
})
export class NListGroupItem {
  column = input('');
  @ContentChild(TemplateRef) public template!: TemplateRef<any>;
}


@Component({
  selector: 'alg-list-group',
  imports: [
    NgTemplateOutlet,
    RouterLink
  ],
  templateUrl: './list-group.component.html',
  styleUrl: './list-group.component.css'
})
export class ListGroupComponent implements AfterContentInit {

  items = input<IListGroupItem[]>([]);
  borderless   = input(false, {transform: booleanAttribute});
  pointer   = input(false, {transform: booleanAttribute});
  class = input('',{alias:'class-list'});
  @ContentChildren(NListGroupItem) itemDefinitions!: QueryList<NListGroupItem>;


  classList = computed(() => {
    const classes = [];
    classes.push(`list-group`);
    if (this.borderless()) classes.push(`list-group-borderless`);
    if (this.class()) classes.push(this.class());
    return classes.join(' ');
  });


  public get displayedItems() {
    return this.items().map((item: IListGroupItem) => item.item);
  }

  public get templates(): { [key: string]: TemplateRef<any> } {

    if (this.itemDefinitions != null) {
      const itemTemplates: { [key: string]: TemplateRef<any> } = {};
      for (const itemGroup of this.itemDefinitions.toArray()) {
        itemTemplates[itemGroup.column() ?? ''] = itemGroup.template;
      }
      return itemTemplates;
    }
    return {};
  }

  ngAfterContentInit() {
    if (this.itemDefinitions != null) {
      for (const item of this.itemDefinitions.toArray()) {
        this.templates[item.column() ?? ''] = item.template;
      }
    }
  }
}
