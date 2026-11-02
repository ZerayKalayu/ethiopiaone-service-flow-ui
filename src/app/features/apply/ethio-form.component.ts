import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
} from "@angular/core";
import type { FormField, ServiceFormSchema } from "../../core/models/service-catalog.model";

/**
 * Angular wrapper around `@bpmn-io/form-js`. The library owns the form: this
 * component translates the backend's flat {@link FormField} list into a
 * form-js schema, hands it to the library, and re-emits the library's submit
 * and change events as ordinary Angular outputs. No parent needs to know
 * form-js exists.
 *
 * form-js is imported dynamically so it stays out of the eager bundle, matching
 * how bpmn-js is handled elsewhere in this app.
 *
 * The translation is exported so it can be tested without a DOM.
 */

export interface FormJsFileField {
  key: string;
  label: string;
  required?: boolean;
  /**
   * `multiple: true` from the designer: render the multi-file uploader instead
   * of the single-file picker.
   */
  multiple?: boolean;
  /** Comma-separated `accept` list, e.g. "image/png,application/pdf". */
  accept?: string;
  maxFiles?: number;
  maxFileSizeMb?: number;
  maxTotalSizeMb?: number;
}

/** The subset of the form-js `Form` instance this component drives. */
export interface FormJsForm {
  importSchema(schema: unknown, data?: Record<string, unknown>): Promise<unknown>;
  on(
    event: string,
    handler: (payload: { data: Record<string, unknown>; errors: Record<string, string[]> }) => void
  ): void;
  destroy(): void;
}

/**
 * Creates the form-js instance the component drives. May be async so the real
 * implementation can load the library on demand.
 */
export type FormJsFactory = (container: Element) => FormJsForm | Promise<FormJsForm>;

/**
 * The real library, loaded on demand so it stays out of the eager bundle,
 * matching how bpmn-js is handled elsewhere in this app.
 */
export const loadFormJs: FormJsFactory = async (container) => {
  // The viewer subpackage directly: the umbrella `@bpmn-io/form-js` entry point
  // also re-exports the editor and playground, which the citizen form does not
  // need and which roughly double the chunk this import pulls down.
  const { Form } = await import("@bpmn-io/form-js-viewer");
  return new Form({ container }) as unknown as FormJsForm;
};

/**
 * Maps the backend's `FormFieldType` onto form-js component types. Anything
 * unrecognised degrades to a textfield rather than rendering nothing.
 */
const COMPONENT_TYPE: Record<string, string> = {
  TEXT: 'textfield',
  DATE: 'datetime',
  NUMBER: 'number',
  BOOLEAN: 'checkbox',
  ENUM: 'select',
  FILE: 'filepicker',
};

/**
 * Turns the backend's flat field list into a form-js schema. Returns null when
 * there is nothing to render, so the caller can show its empty state.
 *
 * form-js documents (`components[]`) are the single source of truth and are
 * passed through untouched. JSON Schema documents (`properties`) are translated
 * via {@link fromJsonSchema}. The legacy flat `fields` list (FormFieldType)
 * is only used as a last resort for known legacy forms.
 */
function isFileComponent(component: unknown): boolean {
  if (!component || typeof component !== 'object') return false;
  const c = component as Record<string, unknown>;
  const type = typeof c['type'] === 'string' ? c['type'].toLowerCase() : '';
  if (type === 'filepicker' || type === 'file' || type === 'fileupload') {
    return true;
  }
  // Some form-js versions use 'type' with different casing
  if (c['type'] === 'filepicker') return true;
  return false;
}

/** The numeric fields a file field may carry from the designer. */
const FILE_NUMERIC_ATTRIBUTES = ['maxFiles', 'maxFileSizeMb', 'maxTotalSizeMb'] as const;

function positiveNumber(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * The multi-file attributes of a file component, read from either a form-js
 * document (where the designer stored them as plain properties) or the JSON
 * Schema extras the modeler's codec writes (`x-form-js-*`).
 */
function fileFieldExtras(source: Record<string, unknown>): Partial<FormJsFileField> {
  const extras: Partial<FormJsFileField> = {};

  const multiple = source['multiple'] ?? source['x-form-js-multiple'];
  if (multiple === true || multiple === 'true') {
    extras.multiple = true;
  }

  const accept = source['accept'] ?? source['x-form-js-accept'];
  if (typeof accept === 'string' && accept.trim().length > 0) {
    extras.accept = accept.trim();
  }

  const camel: Record<string, string> = {
    maxFiles: 'x-form-js-max-files',
    maxFileSizeMb: 'x-form-js-max-file-size-mb',
    maxTotalSizeMb: 'x-form-js-max-total-size-mb',
  };
  for (const attribute of FILE_NUMERIC_ATTRIBUTES) {
    const value = positiveNumber(source[attribute] ?? source[camel[attribute]]);
    if (value !== undefined) {
      extras[attribute] = value;
    }
  }

  return extras;
}

function extractFileFields(components: unknown[]): FormJsFileField[] {
  const result: FormJsFileField[] = [];
  for (const comp of components) {
    if (!comp || typeof comp !== 'object') continue;
    const c = comp as Record<string, unknown>;
    if (Array.isArray(c['components'])) {
      result.push(...extractFileFields(c['components'] as unknown[]));
    }
    if (isFileComponent(c)) {
      const key = typeof c['key'] === 'string' ? c['key'] : (typeof c['id'] === 'string' ? c['id'] : '');
      if (key) {
        const label = typeof c['label'] === 'string' ? c['label'] : key;
        const validate = c['validate'] as Record<string, unknown> | undefined;
        result.push({ key, label, required: !!validate?.['required'], ...fileFieldExtras(c) });
      }
    }
  }
  return result;
}

function stripFileComponents(components: unknown[]): unknown[] {
  const result: unknown[] = [];
  for (const comp of components) {
    if (!comp || typeof comp !== 'object') continue;
    const c = comp as Record<string, unknown>;
    if (isFileComponent(c)) {
      // Drop filepicker components - we render custom uploader outside form-js
      continue;
    }
    if (Array.isArray(c['components'])) {
      const cloned = { ...c, components: stripFileComponents(c['components'] as unknown[]) };
      result.push(cloned);
      continue;
    }
    result.push(comp);
  }
  return result;
}

function stripFilePickersFromSchema(schema: unknown): { schema: unknown; fileFields: FormJsFileField[] } {
  if (!schema || typeof schema !== 'object') {
    return { schema, fileFields: [] };
  }
  const s = schema as Record<string, unknown>;
  if (Array.isArray(s['components'])) {
    const fileFields = extractFileFields(s['components'] as unknown[]);
    if (fileFields.length === 0) {
      return { schema, fileFields: [] };
    }
    const stripped = { ...s, components: stripFileComponents(s['components'] as unknown[]) };
    return { schema: stripped, fileFields };
  }
  return { schema, fileFields: [] };
}

export function toFormSchema(schema: unknown): unknown | null {
  if (!schema) {
    return null;
  }

  // Direct form-js document
  if (Array.isArray((schema as { components?: unknown[] }).components)) {
    return schema;
  }

  // Carrier objects may wrap the schema
  const carrier = schema as Record<string, unknown>;

  // Prefer raw form-js/json schema carried on the wrapper
  const raw = carrier['formSchema'];
  if (raw && typeof raw === 'object') {
    const result = toFormSchema(raw);
    if (result) {
      return result;
    }
  }

  // Also check for schema nested under other common keys
  for (const key of ['schema', 'form', 'document']) {
    const nested = carrier[key];
    if (nested && typeof nested === 'object') {
      const result = toFormSchema(nested);
      if (result) {
        return result;
      }
    }
  }

  // JSON Schema document
  const properties = carrier['properties'];
  if (properties && typeof properties === 'object' && !Array.isArray(properties)) {
    return fromJsonSchema(schema as Record<string, unknown>);
  }

  // Legacy flat fields list (FormFieldType) - kept for backward compatibility
  const fields = (carrier as Partial<ServiceFormSchema>).fields;
  if (!Array.isArray(fields) || fields.length === 0) {
    return null;
  }
  return { type: 'default', components: (fields as any[]).map(toComponent) };
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === "object" ? (value as UnknownRecord) : {};
}

/**
 * JSON Schema back to a form-js document — the P4 read side of the modeler's
 * `toJsonSchema` (form-schema-codec.ts), ported so the citizen renderer sees
 * every field meaning the editor stored: `x-form-js-type` (so a dropdown comes
 * back as a select, not a text field), enum choices, required flags, numeric
 * bounds and lengths, and label/description. Fields land in a single vertical
 * stack in property order; layout (rows/groups) has no JSON Schema home and
 * stays lost, exactly as the modeler's forward direction documents.
 */
export function fromJsonSchema(jsonSchema: Record<string, unknown>): unknown | null {
  const properties = asRecord(jsonSchema["properties"]);
  const required = new Set(
    Array.isArray(jsonSchema["required"]) ? (jsonSchema["required"] as string[]) : []
  );

  const components = Object.entries(properties).map(([key, raw]) => {
    const property = asRecord(raw);
    const allowed = Array.isArray(property["enum"]) ? (property["enum"] as unknown[]) : [];
    // An enum with no recorded form-js type is a select, not a text field: the
    // choices are in the schema, and rendering them as text would drop them.
    const formJsType = String(
      property["x-form-js-type"] ??
        (allowed.length > 0 ? "select" : formJsTypeFor(String(property["type"] ?? ""), property["format"] as string | undefined))
    );

    // Workaround for typo in database: "fllName" -> "fileName"
    const componentKey = key === 'fllName' ? 'fileName' : key;

    const titleVal = property["title"];
    const descriptionVal = property["description"];
    const labelFromTitle =
      typeof titleVal === "string" && titleVal.trim() !== "" && titleVal !== componentKey
        ? titleVal
        : undefined;
    const labelFromDescription =
      typeof descriptionVal === "string" && descriptionVal.trim() !== "" ? descriptionVal : undefined;
    const component: UnknownRecord = {
      id: componentKey,
      key: componentKey,
      type: formJsType,
      label: firstDefined(labelFromTitle, labelFromDescription, titleVal, property["label"]) ?? componentKey,
    };
    if (property["description"] !== undefined) {
      component["description"] = property["description"];
    }
    // form-js datetime fields key their visible label off `dateLabel`; carry it
    // across (seeding from title/description for older rows) so the citizen sees
    // the label instead of a bare "mm/dd/yyyy" placeholder.
    // NOTE: we also fall back to the raw `titleVal` (even when it equals the key)
    // because a datetime field whose title happens to equal its camelCase key name
    // (e.g. `"title": "dateOfBirth"` on key `"dateOfBirth"`) would otherwise end
    // up with no dateLabel at all, causing form-js to show only "mm/dd/yyyy" with
    // no visible field label.
    if (formJsType === "datetime") {
      const dateLabel = firstDefined(
        property["x-form-js-date-label"],
        property["dateLabel"],
        labelFromTitle,
        labelFromDescription,
        titleVal,
      );
      if (dateLabel !== undefined) {
        component["dateLabel"] = dateLabel;
      }
      const timeLabel = firstDefined(property["x-form-js-time-label"], property["timeLabel"]);
      if (timeLabel !== undefined) {
        component["timeLabel"] = timeLabel;
      }
    }
    for (const attribute of ["min", "max", "maxLength"]) {
      if (property[attribute] !== undefined) {
        component[attribute] = property[attribute];
      }
    }
    if (required.has(key)) {
      component["validate"] = { required: true };
    }
    if (allowed.length > 0) {
      component["valuesSource"] = "static";
      component["values"] = allowed.map((value) => ({ value, label: String(value) }));
    }
    if (isFileComponent(component)) {
      // `multiple`/`accept`/limits have no JSON Schema home; the modeler's codec
      // stores them as `x-form-js-*` extras. Carry them onto the component so
      // the apply page can render the multi-file uploader for this field.
      Object.assign(component, fileFieldExtras(property));
    }
    return component;
  });

  if (components.length === 0) {
    return null;
  }
  return { type: "default", components };
}

/** The form-js component type for a JSON Schema primitive. */
function formJsTypeFor(jsonSchemaType: string, format?: string): string {
  switch (jsonSchemaType) {
    case "number":
    case "integer":
      return "number";
    case "boolean":
      return "checkbox";
    case "string":
      if (format === "binary" || format === "file") {
        return "filepicker";
      }
      return "textfield";
    default:
      return "textfield";
  }
}

/** The first argument that is neither undefined nor null. */
function firstDefined(...values: unknown[]): unknown {
  for (const value of values) {
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

/** One backend `FormField` to one form-js component. */
function toComponent(field: FormField): Record<string, unknown> {
  const component: Record<string, unknown> = {
    key: field.key,
    label: field.label || field.key,
    type: COMPONENT_TYPE[field.type] ?? 'textfield',
  };

  if (field.required) {
    component['validate'] = { required: true };
  }
  if (field.type === 'ENUM' && field.allowedValues?.length) {
    component['valuesSource'] = 'static';
    component['values'] = field.allowedValues.map((value) => ({
      label: value,
      value,
    }));
  }
  if (field.min != null) {
    component['min'] = field.min;
  }
  if (field.max != null) {
    component['max'] = field.max;
  }
  if (field.maxLength != null) {
    component['maxLength'] = field.maxLength;
  }
  if (field.multiple === true) {
    component['multiple'] = true;
  }
  return component;
}

@Component({
  selector: "ethio-form",
  standalone: true,
  template: `
    <div #formContainer class="ethio-form"></div>
    @if (loading) {
      <p class="ethio-form__empty">Loading form…</p>
    } @else if (!hasFields) {
      <p class="ethio-form__empty">No form schema available for this service.</p>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .ethio-form {
        font-family: inherit;
      }
      .ethio-form__empty {
        margin: 0;
        color: rgba(0, 0, 0, 0.6);
        font-size: 14px;
      }
    `,
  ],
})
export class EthioFormComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild("formContainer", { static: true }) formContainer!: ElementRef<HTMLDivElement>;

  /**
   * Either the backend's `ServiceFormSchema` (a `fields` list), a raw
   * form-js schema (`components` array), or a JSON Schema document
   * (`properties`) — the PUBLISHED package form. All three are translated by
   * `toFormSchema`; form-js and JSON Schema shapes carry every field meaning,
   * the flat `fields` list only what fits its lossy TEXT-only shape.
   */
  @Input() schema?: ServiceFormSchema | { components?: unknown[] } | null;

  /** Seed values, applied when the schema is imported. */
  @Input() data: Record<string, unknown> = {};

  /**
   * Fires on submit with the collected values. Only emitted when form-js
   * reports no validation errors, so a consumer can treat it as "the user
   * submitted a valid form".
   */
  @Output() submitted = new EventEmitter<Record<string, unknown>>();

  /** Fires whenever a field value changes, before any submit. */
  @Output() valueChanged = new EventEmitter<Record<string, unknown>>();

  /** Fires when the user submits but form-js reports validation errors. */
  @Output() validationFailed = new EventEmitter<Record<string, string[]>>();

  /** Fires if the schema could not be rendered. */
  @Output() renderError = new EventEmitter<string>();

  /** Emits filepicker components extracted from form-js schema (rendered by parent with custom uploader). */
  @Output() fileFields = new EventEmitter<FormJsFileField[]>();

  private readonly zone = inject(NgZone);

  /**
   * How the form-js instance is obtained. Overridable so tests can drive the
   * component without loading the library.
   */
  @Input() formFactory: FormJsFactory = loadFormJs;

  private form: FormJsForm | null = null;
  private viewReady = false;

  /** Guards against a slow import resolving after a newer schema arrived. */
  private renderToken = 0;

  /**
   * Until this timestamp a `data` input change is treated as the echo of a
   * `valueChanged` we emitted (the host merges and feeds it back). Re-rendering
   * on every echo rebuilds the form while the user is typing and destroys the
   * focused field, so those echoes are suppressed.
   */
  private echoUntil = 0;

  hasFields = false;

  /** True while a schema is being fetched and rendered, so the empty state does not flash. */
  loading = false;

  ngAfterViewInit(): void {
    this.viewReady = true;
    void this.render();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Re-render for either input. A new schema means a different form (the
    // service changed); new seed data means the same form with fresh values.
    if (changes["schema"] || changes["data"]) {
      if (changes["schema"]) {
        this.hasFields = this.resolveSchema() !== null;
      }
      if (this.viewReady && changes["schema"]) {
        void this.render();
      } else if (this.viewReady && changes["data"] && Date.now() < this.echoUntil) {
        // Echo of our own emission — the form already holds these values.
        return;
      } else if (this.viewReady && changes["data"]) {
        void this.render();
      }
    }
  }

  ngOnDestroy(): void {
    this.renderToken++;
    this.form?.destroy();
    this.form = null;
  }

  private async render(): Promise<void> {
    if (!this.viewReady) {
      return;
    }
    const token = ++this.renderToken;
    const resolved = this.resolveSchema();
    // Extract and strip filepicker components so we only render our custom uploader
    const { schema, fileFields } = stripFilePickersFromSchema(resolved);
    this.fileFields.emit(fileFields);
    if (!schema) {
      // No form to show (service deselected or unconfigured): tear down whatever
      // was rendered so the previous service's fields don't linger.
      this.form?.destroy();
      this.form = null;
      this.hasFields = false;
      this.loading = false;
      return;
    }

    // Defer the flag past an await: `render` is called from ngOnChanges, which runs
    // inside change detection, and mutating a bound field synchronously there
    // trips NG0100.
    await Promise.resolve();
    if (token !== this.renderToken) {
      return;
    }
    this.loading = true;
    try {
      // form-js renders outside Angular, so its own event handling does not
      // trigger change detection per keystroke.
      if (!this.form) {
        const container = this.formContainer.nativeElement;
        const factory = this.formFactory;
        const form = await this.zone.runOutsideAngular(() => factory(container));
        if (token !== this.renderToken) {
          return;
        }
        this.form = form;
        form.on("submit", (payload) => {
          this.zone.run(() => {
            if (payload.errors && Object.keys(payload.errors).length) {
              this.validationFailed.emit(payload.errors);
              return;
            }
            this.submitted.emit(payload.data ?? {});
          });
        });
        form.on("changed", (payload) => {
          this.echoUntil = Date.now() + 500;
          this.zone.run(() => this.valueChanged.emit(payload?.data ?? {}));
        });
      }

      await this.form!.importSchema(schema, this.data ?? {});
      if (token !== this.renderToken) {
        return;
      }
      this.hasFields = true;
    } catch (err) {
      if (token !== this.renderToken) {
        return;
      }
      this.hasFields = false;
      this.renderError.emit(err instanceof Error ? err.message : String(err));
    } finally {
      if (token === this.renderToken) {
        this.loading = false;
      }
    }
  }

  /** Translates whichever schema shape arrived into a form-js schema. */
  private resolveSchema(): unknown | null {
    return toFormSchema(this.schema);
  }
}
