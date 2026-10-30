import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApplyPage } from './apply';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import { CitizenApplicationService } from '../../core/services/citizen-application.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { of } from 'rxjs';

describe('ApplyPage attachments', () => {
  let fixture: ComponentFixture<ApplyPage>;
  let component: ApplyPage;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApplyPage],
      providers: [
        { provide: ServiceCatalogService, useValue: { listCategories: () => of([]), listServices: () => of([]), listServiceTypes: () => of([]), getFormSchema: () => of(null) } },
        { provide: CitizenApplicationService, useValue: {} },
        { provide: MatSnackBar, useValue: { open: () => ({}) } },
        { provide: Router, useValue: { navigate: () => Promise.resolve(true) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ApplyPage);
    component = fixture.componentInstance;
  });

  it('renders exactly one label and one file input for an attachment field', () => {
    (component as any).schema.set({
      serviceId: 'svc-1',
      serviceCategory: 'PASSPORT',
      bpmnProcessId: 'Passport_Process',
      type: 'NEW',
      title: 'Passport application',
      configured: true,
      fields: [
        {
          key: 'attachments',
          label: 'Attach File Name',
          type: 'FILE',
          required: true,
          allowedValues: [],
        },
      ],
    } as any);
    (component as any).selectedServiceId = 'svc-1';
    fixture.detectChanges();

    const labels = fixture.nativeElement.querySelectorAll('label.apply__file-label');
    const inputs = fixture.nativeElement.querySelectorAll('input[type="file"].apply__file-input');
    expect(labels.length).toBe(1);
    expect(inputs.length).toBe(1);
    expect(labels[0].getAttribute('for')).toBe('attachments');
    expect(inputs[0].getAttribute('id')).toBe('attachments');
    expect(labels[0].textContent.trim()).toBe('Attach File Name');
  });
});
