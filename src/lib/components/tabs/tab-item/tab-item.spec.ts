import {ComponentFixture, TestBed} from '@angular/core/testing';
import {TabItem} from './tab-item';

describe('TabItem', () => {
  let component: TabItem;
  let fixture: ComponentFixture<TabItem>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TabItem],
    }).compileComponents();

    fixture = TestBed.createComponent(TabItem);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose projected content template', () => {
    expect(component.content()).toBeTruthy();
  });
});
