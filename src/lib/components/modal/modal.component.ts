import { Component, Inject, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

export interface ModalConfig {
  title?: string;
  showCloseButton?: boolean;
  panelClass?: string | string[];
}

@Component({
  selector: 'alg-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    'class': 'modal fade show d-block',
    'style': 'background: rgba(0,0,0,0.5);'
  }
})
export class ModalComponent {
  constructor(
    public dialogRef: DialogRef<ModalComponent>,
    @Inject(DIALOG_DATA) public data: any
  ) {}

  get config(): ModalConfig {
    return this.data?.config || {};
  }

  close(): void {
    this.dialogRef.close();
  }
}
