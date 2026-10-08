import { ComponentRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EthioFormComponent, type FormJsForm } from './ethio-form.component';
import type { ServiceFormSchema } from '../../core/models/service-catalog.model';

/**
 * Component behaviour that is ours rather than the library's: when it decides
 * to render, how it reports failures, and how it re-emits library events as
 * Angular outputs. The form-js instance is injected rather than loaded, so
 * these tests do not depend on the library rendering in jsdom. Schema
 * translation is covered in ethio-form-schema.spec.ts.
 */

type Field = ServiceFormSchema['fields'][number];

const schemaWith = (fields: Field[]): ServiceFormSchema =>
  ({
    serviceId: 'svc-1',
    serviceCategory: 'PASSPORT',
    bpmnProcessId: 'Passport_Process',
    type: 'NEW',
    title: 'Passport application',
    configured: true,
    fields,
  }) as ServiceFormSchema;

const textField = (over: Partial<Field> = {}): Field =>
  ({
    key: 'applicationType',
    label: 'Application Type',
    type: 'TEXT',
    required: false,
    allowedValues: [],
    ...over,
  }) as Field;

/** A stand-in for the form-js instance that records what the component asked of it. */
class FakeForm implements FormJsForm {
  static last: FakeForm | null = null;
  static lastFactory: ((c: Element) => Promise<FormJsForm>) | null = null;
  static failNextFactory: string | null = null;
  static rejectImportSchema = false;

  container: Element | null = null;
  data: Record<string, unknown> | null = null;
  schema: unknown = null;
  destroyed = false;

  private handlers = new Map<string, (p: never) => void>();

  constructor(container?: Element) {
    this.container = container ?? null;
    FakeForm.last = this;
  }

  static async factory(container: Element): Promise<FormJsForm> {
    FakeForm.lastFactory = FakeForm.factory;
    if (FakeForm.failNextFactory) {
      const message = FakeForm.failNextFactory;
      FakeForm.failNextFactory = null;
      throw new Error(message);
    }
    return new FakeForm(container);
  }

  static reset(): void {
    FakeForm.last = null;
    FakeForm.failNextFactory = null;
    FakeForm.rejectImportSchema = false;
  }

  on(event: string, handler: (p: never) => void): void {
    this.handlers.set(event, handler);
  }

  async importSchema(schema: unknown, data?: Record<string, unknown>): Promise<void> {
    this.schema = schema;
    this.data = data ?? null;
    if (FakeForm.rejectImportSchema) {
      throw new Error('bad schema');
    }
  }

  destroy(): void {
    this.destroyed = true;
  }

  /** Simulate the library reporting an event to the component. */
  emit(event: 'submit' | 'changed', payload: unknown): void {
    this.handlers.get(event)?.(payload as never);
  }
}

describe('EthioFormComponent', () => {
  let fixture: ComponentFixture<EthioFormComponent>;
  let component: EthioFormComponent;
  let componentRef: ComponentRef<EthioFormComponent>;

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    for (let i = 0; i < 5; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  beforeEach(async () => {
    FakeForm.reset();
    await TestBed.configureTestingModule({
      imports: [EthioFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(EthioFormComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    component.formFactory = FakeForm.factory;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('does not load the library when no schema is given', async () => {
    await settle();

    expect(FakeForm.last).toBeNull();
    expect(component.hasFields).toBe(false);
  });

  it('shows the empty state when no schema is given', async () => {
    await settle();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No form schema available'
    );
  });

  it('shows a loading state instead of the empty state while rendering', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    component.formFactory = async (container) => {
      await gate;
      return new FakeForm(container);
    };
    componentRef.setInput('schema', schemaWith([textField()]));
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();

    expect(component.loading).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loading form');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'No form schema available'
    );

    release();
    await settle();

    expect(component.loading).toBe(false);
    expect(component.hasFields).toBe(true);
  });

  it('treats an empty field list as unconfigured and does not load the library', async () => {
    component.schema = schemaWith([]);

    await settle();

    expect(component.hasFields).toBe(false);
    expect(FakeForm.last).toBeNull();
  });

  it('loads the library once and hands it the translated schema', async () => {
    component.schema = schemaWith([textField()]);

    await settle();

    expect(FakeForm.last).not.toBeNull();
    expect(component.hasFields).toBe(true);
    expect(FakeForm.last!.schema).toEqual({
      type: 'default',
      components: [{ key: 'applicationType', label: 'Application Type', type: 'textfield' }],
    });
  });

  it('passes the seed data through to the library', async () => {
    component.schema = schemaWith([textField()]);
    component.data = { applicationType: 'RENEWAL' };

    await settle();

    expect(FakeForm.last!.data).toEqual({ applicationType: 'RENEWAL' });
  });

  it('reuses the same instance when only the seed data changes', async () => {
    componentRef.setInput('schema', schemaWith([textField()]));
    await settle();
    const first = FakeForm.last;

    componentRef.setInput('data', { applicationType: 'NEW PASSPORT' });
    await settle();

    expect(FakeForm.last).toBe(first);
    expect(first!.data).toEqual({ applicationType: 'NEW PASSPORT' });
  });

  it('re-renders the new form when the schema changes', async () => {
    componentRef.setInput('schema', schemaWith([textField()]));
    await settle();
    const first = FakeForm.last;

    componentRef.setInput(
      'schema',
      schemaWith([
        textField({ key: 'fullName', label: 'Full Name' }),
        textField({ key: 'dateOfBirth', label: 'Date of birth', type: 'DATE' }),
      ])
    );
    await settle();

    expect(component.hasFields).toBe(true);
    expect(first!.schema).toEqual({
      type: 'default',
      components: [
        { key: 'fullName', label: 'Full Name', type: 'textfield' },
        { key: 'dateOfBirth', label: 'Date of birth', type: 'datepicker' },
      ],
    });
  });

  it('tears the form down when the schema goes away', async () => {
    componentRef.setInput('schema', schemaWith([textField()]));
    await settle();
    const instance = FakeForm.last!;

    componentRef.setInput('schema', null);
    await settle();

    expect(instance.destroyed).toBe(true);
    expect(component.hasFields).toBe(false);
  });

  it('emits submitted with the data the library collected', async () => {
    component.schema = schemaWith([textField()]);
    await settle();

    let emitted: Record<string, unknown> | undefined;
    component.submitted.subscribe((v) => (emitted = v));

    FakeForm.last!.emit('submit', {
      data: { applicationType: 'NEW PASSPORT' },
      errors: {},
    });

    expect(emitted).toEqual({ applicationType: 'NEW PASSPORT' });
  });

  it('emits validationFailed and not submitted when the library reports errors', async () => {
    component.schema = schemaWith([textField({ required: true })]);
    await settle();

    let submitted = false;
    let failed: Record<string, string[]> | undefined;
    component.submitted.subscribe(() => (submitted = true));
    component.validationFailed.subscribe((v) => (failed = v));

    FakeForm.last!.emit('submit', { data: {}, errors: { applicationType: ['required'] } });

    expect(submitted).toBe(false);
    expect(failed).toEqual({ applicationType: ['required'] });
  });

  it('emits valueChanged as the user edits fields', async () => {
    component.schema = schemaWith([textField()]);
    await settle();

    let changed: Record<string, unknown> | undefined;
    component.valueChanged.subscribe((v) => (changed = v));

    FakeForm.last!.emit('changed', { data: { applicationType: 'RENEWAL' } });

    expect(changed).toEqual({ applicationType: 'RENEWAL' });
  });

  it('reports a load failure instead of throwing', async () => {
    FakeForm.failNextFactory = 'library unavailable';
    let error = '';
    component.renderError.subscribe((v) => (error = v));
    component.schema = schemaWith([textField()]);

    await settle();

    expect(error).toBe('library unavailable');
    expect(component.hasFields).toBe(false);
  });

  it('reports a schema-import failure instead of throwing', async () => {
    FakeForm.rejectImportSchema = true;
    let error = '';
    component.renderError.subscribe((v) => (error = v));
    component.schema = schemaWith([textField()]);

    await settle();

    expect(error).toBe('bad schema');
    expect(component.hasFields).toBe(false);
  });

  it('destroys the library instance on teardown', async () => {
    component.schema = schemaWith([textField()]);
    await settle();
    const instance = FakeForm.last!;

    fixture.destroy();

    expect(instance.destroyed).toBe(true);
  });
});
