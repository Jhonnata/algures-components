import {Component} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Tabs} from './tabs';
import {TabItem} from './tab-item/tab-item';

@Component({
  standalone: true,
  imports: [Tabs, TabItem],
  template: `
    <alg-tabs>
      <alg-tab-item label="Presencial">
        <p data-testid="panel-presencial">Conteudo Presencial</p>
      </alg-tab-item>
      <alg-tab-item label="Online ao Vivo">
        <p data-testid="panel-online">Conteudo Online</p>
      </alg-tab-item>
    </alg-tabs>
  `,
})
class TabsHostComponent {}

describe('Tabs', () => {
  let fixture: ComponentFixture<TabsHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TabsHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TabsHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render first tab as active by default', () => {
    const buttons = fixture.nativeElement.querySelectorAll('.tab-item');
    expect(buttons.length).toBe(2);
    expect(buttons[0].classList.contains('active')).toBeTruthy();
    expect(buttons[1].classList.contains('active')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('[data-testid="panel-presencial"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="panel-online"]')).toBeFalsy();
  });

  it('should switch active tab and panel on click', () => {
    const buttons = fixture.nativeElement.querySelectorAll('.tab-item');
    buttons[1].click();
    fixture.detectChanges();

    expect(buttons[0].classList.contains('active')).toBeFalsy();
    expect(buttons[1].classList.contains('active')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="panel-presencial"]')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('[data-testid="panel-online"]')).toBeTruthy();
  });
});
