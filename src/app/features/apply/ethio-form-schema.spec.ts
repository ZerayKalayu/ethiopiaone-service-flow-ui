import type { ServiceFormSchema } from '../../core/models/service-catalog.model';
import { toFormSchema } from './ethio-form.component';

/**
 * The backend sends a flat field list; form-js wants a `components` array. This
 * covers that translation, including the awkward parts: type mapping, required
 * flags, enum values and numeric bounds.
 */

type Field = ServiceFormSchema['fields'][number];

const field = (over: Partial<Field> = {}): Field =>
  ({
    key: 'applicationType',
    label: 'Application Type',
    type: 'TEXT',
    required: false,
    allowedValues: [],
    ...over,
  }) as Field;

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

const componentsOf = (schema: unknown): Record<string, unknown>[] =>
  (schema as { components: Record<string, unknown>[] }).components;

describe('toFormSchema', () => {
  it('returns null when there is no schema at all', () => {
    expect(toFormSchema(null)).toBeNull();
    expect(toFormSchema(undefined)).toBeNull();
  });

  it('returns null when the field list is empty, so the caller shows its empty state', () => {
    expect(toFormSchema(schemaWith([]))).toBeNull();
  });

  it('returns null when fields is missing rather than a list', () => {
    expect(toFormSchema({ configured: true })).toBeNull();
  });

  it('builds a form-js default schema from the field list', () => {
    const schema = toFormSchema(
      schemaWith([
        field({ key: 'applicationType' }),
        field({ key: 'reason' }),
        field({ key: 'processingOption' }),
      ])
    ) as { type: string };

    expect(schema.type).toBe('default');
    expect(componentsOf(schema).map((c) => c['key'])).toEqual([
      'applicationType',
      'reason',
      'processingOption',
    ]);
  });

  it('maps every backend field type to its form-js component type', () => {
    const schema = toFormSchema(
      schemaWith([
        field({ key: 'a', type: 'TEXT' }),
        field({ key: 'b', type: 'NUMBER' }),
        field({ key: 'c', type: 'DATE' }),
        field({ key: 'd', type: 'BOOLEAN' }),
        field({ key: 'e', type: 'ENUM', allowedValues: ['X'] }),
      ])
    );

    expect(componentsOf(schema).map((c) => c['type'])).toEqual([
      'textfield',
      'number',
      'datetime',
      'checkbox',
      'select',
    ]);
  });

  it('degrades an unrecognised type to a textfield rather than rendering nothing', () => {
    const schema = toFormSchema(schemaWith([field({ type: 'NOT_A_TYPE' as never })]));

    expect(componentsOf(schema)[0]['type']).toBe('textfield');
  });

  it('carries the label, falling back to the key when there is none', () => {
    const schema = toFormSchema(
      schemaWith([field({ key: 'reason', label: 'Reason for application' }), field({ key: 'bare', label: '' })])
    );
    const components = componentsOf(schema);

    expect(components[0]['label']).toBe('Reason for application');
    expect(components[1]['label']).toBe('bare');
  });

  it('marks required fields and leaves optional ones unvalidated', () => {
    const schema = toFormSchema(
      schemaWith([field({ key: 'reason', required: true }), field({ key: 'note', required: false })])
    );
    const components = componentsOf(schema);

    expect(components[0]['validate']).toEqual({ required: true });
    expect(components[1]['validate']).toBeUndefined();
  });

  it('turns enum allowed values into a static values list', () => {
    const schema = toFormSchema(
      schemaWith([
        field({
          key: 'applicationType',
          type: 'ENUM',
          allowedValues: ['NEW PASSPORT', 'RENEWAL'],
        }),
      ])
    );
    const component = componentsOf(schema)[0];

    expect(component['valuesSource']).toBe('static');
    expect(component['values']).toEqual([
      { label: 'NEW PASSPORT', value: 'NEW PASSPORT' },
      { label: 'RENEWAL', value: 'RENEWAL' },
    ]);
  });

  it('omits values for an enum with no allowed values', () => {
    const schema = toFormSchema(schemaWith([field({ key: 'e', type: 'ENUM', allowedValues: [] })]));

    expect(componentsOf(schema)[0]['values']).toBeUndefined();
  });

  it('carries numeric bounds and max length when present', () => {
    const schema = toFormSchema(
      schemaWith([
        field({ key: 'age', type: 'NUMBER', min: 18, max: 120 }),
        field({ key: 'note', maxLength: 500 }),
      ])
    );
    const components = componentsOf(schema);

    expect(components[0]['min']).toBe(18);
    expect(components[0]['max']).toBe(120);
    expect(components[1]['maxLength']).toBe(500);
  });

  it('keeps a zero bound rather than treating it as absent', () => {
    const schema = toFormSchema(schemaWith([field({ key: 'n', type: 'NUMBER', min: 0 })]));

    expect(componentsOf(schema)[0]['min']).toBe(0);
  });

  it('passes an existing form-js schema through untranslated', () => {
    const raw = { type: 'default', components: [{ key: 'x', type: 'textfield' }] };

    expect(toFormSchema(raw)).toBe(raw);
  });

  it('passes a form-js schema with groups, conditionals and filepicker through untouched', () => {
    const raw = {
      type: 'default',
      keyed: true,
      components: [
        {
          type: 'group',
          label: 'Personal details',
          components: [
            { key: 'fullName', type: 'textfield', label: 'Full name', validate: { required: true } },
            { key: 'dob', type: 'datetime', label: 'Date of birth' },
          ],
        },
        {
          key: 'hasId',
          type: 'checkbox',
          label: 'I have ID',
        },
        {
          key: 'idNumber',
          type: 'textfield',
          label: 'ID Number',
          conditional: { hide: '==', left: 'hasId', right: false },
        },
        {
          key: 'attachment',
          type: 'filepicker',
          label: 'Attachment',
          validate: { required: true },
        },
      ],
    };

    const result = toFormSchema(raw) as any;
    expect(result).toBe(raw);
    expect(result.components[0].type).toBe('group');
    expect(result.components[3].type).toBe('filepicker');
    expect(result.components[2].conditional).toEqual({ hide: '==', left: 'hasId', right: false });
  });
});

/**
 * P4: the citizen /apply page now also receives the raw JSON Schema of the
 * service's PUBLISHED package form. That document must survive translation —
 * it is the only view carrying enum choices, required flags and bounds that
 * the flattened `fields` list drops.
 */
describe('toFormSchema with a raw JSON Schema document', () => {
  const jsonSchema = {
    type: 'object',
    properties: {
      businessType: {
        title: 'Business type',
        type: 'string',
        enum: ['sole_proprietorship', 'corporation'],
        'x-form-js-type': 'select',
      },
      shareCapital: { title: 'Share capital', type: 'number', min: 0 },
      reason: { type: 'string' },
    },
    required: ['businessType', 'reason'],
  };

  it('translates properties into form-js components in document order', () => {
    const schema = toFormSchema(jsonSchema);

    expect(schema).not.toBeNull();
    expect(componentsOf(schema).map((c) => c['key'])).toEqual([
      'businessType',
      'shareCapital',
      'reason',
    ]);
  });

  it('honours x-form-js-type so a dropdown comes back as a select', () => {
    const components = componentsOf(toFormSchema(jsonSchema));

    expect(components[0]['type']).toBe('select');
    expect(components[1]['type']).toBe('number');
    expect(components[2]['type']).toBe('textfield');
  });

  it('restores required flags, labels and bounds from the property', () => {
    const components = componentsOf(toFormSchema(jsonSchema));

    expect(components[0]['validate']).toEqual({ required: true });
    expect(components[2]['validate']).toEqual({ required: true });
    expect(components[0]['label']).toBe('Business type');
    expect(components[1]['min']).toBe(0);
  });

  it('turns an enum with no recorded form-js type into a select', () => {
    const components = componentsOf(
      toFormSchema({
        type: 'object',
        properties: { tier: { type: 'string', enum: ['a', 'b'] } },
      })
    );

    expect(components[0]['type']).toBe('select');
    expect(components[0]['values']).toEqual([
      { value: 'a', label: 'a' },
      { value: 'b', label: 'b' },
    ]);
  });

  it('returns null for a JSON Schema with no properties, so the empty state shows', () => {
    expect(toFormSchema({ type: 'object', properties: {} })).toBeNull();
  });

  it('sets dateLabel on a datetime field even when its title equals the property key', () => {
    // Regression: when a designer saves a datetime field without changing the
    // auto-generated label, the stored JSON Schema ends up with
    // `"title": "dateOfBirth"` on key `"dateOfBirth"`.  The citizen /apply page
    // was discarding that title (labelFromTitle guard checks title !== key) so
    // `dateLabel` was never set and form-js rendered only "mm/dd/yyyy" with no
    // visible label.
    const schema = toFormSchema({
      type: 'object',
      properties: {
        dateOfBirth: {
          title: 'dateOfBirth',
          'x-form-js-type': 'datetime',
          type: 'string',
        },
      },
    });

    const components = componentsOf(schema);
    expect(components[0]['type']).toBe('datetime');
    expect(components[0]['dateLabel']).toBe('dateOfBirth');
  });

  it('prefers a human-readable title over the key-equal title for the dateLabel', () => {
    // When the designer did type a proper label ("Date of Birth") that differs
    // from the key, it must be preferred.
    const schema = toFormSchema({
      type: 'object',
      properties: {
        dateOfBirth: {
          title: 'Date of Birth',
          'x-form-js-type': 'datetime',
          type: 'string',
        },
      },
    });

    const components = componentsOf(schema);
    expect(components[0]['dateLabel']).toBe('Date of Birth');
  });

  it('prefers the carrier formSchema over its lossy fields flattening', () => {
    const carrier = {
      ...schemaWith([field({ key: 'flattened' })]),
      formSchema: jsonSchema,
    };

    expect(componentsOf(toFormSchema(carrier)).map((c) => c['key'])).toEqual([
      'businessType',
      'shareCapital',
      'reason',
    ]);
  });

  it('falls back to fields when formSchema is null (YAML-configured service)', () => {
    const carrier = {
      ...schemaWith([field({ key: 'flattened' })]),
      formSchema: null,
    };

    expect(componentsOf(toFormSchema(carrier)).map((c) => c['key'])).toEqual(['flattened']);
  });
});
