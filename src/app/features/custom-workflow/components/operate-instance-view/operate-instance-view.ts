import {
  AfterViewInit,
  Component,
  ComponentRef,
  ElementRef,
  EnvironmentInjector,
  Input,
  OnDestroy,
  computed,
  createComponent,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { KeyValuePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { AuthService } from '../../../../core/services/auth.service';
import { concatMap } from 'rxjs';
import {
  CustomWfInstanceDetail,
  CustomWfInstanceEvent,
  CustomWfInstanceRow,
  CustomWfInstanceStatus,
  CustomWfTask,
  CustomWfToken,
  CustomWfTokenEvent,
  CustomWfTokenState,
} from '../../../../core/models/custom-workflow.model';
import { ProcessTokenBadgeComponent } from '../process-token-badge/process-token-badge';

type BpmnModelerLike = {
  importXML(xml: string): Promise<{ warnings: unknown[] }>;
  get(name: 'elementRegistry'): unknown;
  get(name: 'canvas'): unknown;
  get(name: 'overlays'): unknown;
  get(name: 'eventBus'): unknown;
  destroy(): void;
};

/** Minimal bpmn-js overlays surface used by the Operate-style token badge. */
interface TokenBadgeOverlays {
  add(
    elementId: string,
    overlay: {
      id: string;
      position: { bottom: number; left: number };
      scale: { min: number; max: number };
      html: HTMLElement;
    },
  ): void;
  remove(overlayId: string): void;
}

type OperateHoverEvent = {
  gfx: SVGElement;
  element: { id: string };
};

/** Data backing the Operate-style flow-node Details popover. */
interface HoveredFlowNode {
  elementId: string;
  name: string;
  instanceKey: string;
  state: string;
  durationText: string;
  retriesLeft: string;
  x: number;
  y: number;
}

/** One aggregated row of the Operate-style Instance History pane. */
interface InstanceHistoryRow {
  elementId: string;
  taskName: string;
  startedAt: string;
  endedAt: string | null;
  executionCount: number;
}

const ACTIVE_MARKER = 'token-active';
const COMPLETED_MARKER = 'token-completed';
const FLOW_COMPLETED_MARKER = 'flow-completed';
/** Resting monochrome look: every element has a black OUTLINE by default;
 *  only the active task (green outline + token) and the completed happy-path
 *  elements (light blue outline) override it. */
const BLACK_MARKER = 'operate-black';

/** Poll interval for the authoritative badge/task snapshot (badges diff; the diagram is never re-imported). */
const TOKEN_POLL_MS = 5000;

/**
 * Gateway boolean variables each passport user task introduces when
 * completed. Fallback for unknown elements: no toggles (complete directly).
 */
const TASK_GATEWAY_VARS: Record<string, string[]> = {
  Activity_1272mt7: ['docValid'],
  Activity_0pay001: ['paymentValid'],
  Activity_0l9am06: ['approved'],
};

const STATUS_META: Record<CustomWfInstanceStatus, string> = {
  ACTIVE: 'running',
  SUSPENDED: 'suspended',
  INCIDENT: 'incident',
  COMPLETED: 'completed',
  TERMINATED: 'terminated',
  CANCELED: 'canceled',
};

@Component({
  selector: 'app-operate-instance-view',
  imports: [
    KeyValuePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatChipsModule,
    MatCheckboxModule,
    MatSlideToggleModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
  ],
  templateUrl: './operate-instance-view.html',
  styleUrls: ['./operate-instance-view.scss'],
})
export class OperateInstanceViewComponent implements AfterViewInit, OnDestroy {
  /** The custom-engine instance key to render Operate-style. */
  @Input({ required: true }) instanceKey!: string;

  /** Hide action buttons (suspend/resume/cancel/terminate/resolve) — used for citizen-facing views. */
  @Input() readOnly = false;

  private readonly service = inject(CustomWorkflowService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  private readonly canvasHost = viewChild.required<ElementRef<HTMLDivElement>>('canvasHost');

  protected readonly instance = signal<CustomWfInstanceDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly xmlLoading = signal(false);
  protected readonly eventLog = signal<string[]>([]);
  protected readonly activeElements = signal<string[]>([]);
  protected readonly completedElements = signal<string[]>([]);
  protected readonly error = signal('');
  protected readonly actionBusy = signal<string | null>(null);
  protected readonly completeBusy = signal(false);
  protected readonly taskExtraJson = signal<Map<number, string>>(new Map());

  /** Flow-node Details popover shown while hovering a traversed diagram element. */
  protected readonly hoveredNode = signal<HoveredFlowNode | null>(null);

  /** Instance History pane toggles (Operate-style). */
  protected readonly showEndDate = signal(true);
  protected readonly showExecutionCount = signal(true);

  /** Token history grouped per element for the Instance History pane. */
  protected readonly instanceHistory = computed<InstanceHistoryRow[]>(() =>
    this.buildInstanceHistory()
  );
  private readonly gatewayVarState = new Map<number, Record<string, boolean>>();

  private modeler: BpmnModelerLike | null = null;
  private eventSource: EventSource | null = null;
  private elementRegistry: {
    get(elementId: string): { setBusinessObject?: unknown } | undefined;
    getAll(): { id: string }[];
  } | null = null;
  private canvas: {
    removeMarker?(id: string, cls: string): void;
    addMarker?(id: string, cls: string): void;
    zoom?(...args: unknown[]): unknown;
  } | null = null;
  private overlays: TokenBadgeOverlays | null = null;
  private eventBus: {
    on(evt: string, cb: (e: OperateHoverEvent) => void): void;
  } | null = null;
  private pendingTokenSource: string | null = null;
  private readonly travelledFlows = new Set<string>();

  private readonly environmentInjector = inject(EnvironmentInjector);
  /** elementId -> mounted Operate-style token pill badge. */
  private readonly badgeRefs = new Map<string, ComponentRef<ProcessTokenBadgeComponent>>();
  /** elementId -> SSE completion timestamp. Guards against a pre-completion
   *  poll snapshot rolling an already-completed element back to ACTIVE. */
  private readonly sseCompleted = new Map<string, string>();
  private pollTimer: number | null = null;
  private pollSeq = 0;
  private popoverHideTimer: number | null = null;
  /** Live SSE-merged token snapshot; replaced wholesale on every authoritative poll. */
  private liveTokens: CustomWfToken[] | null = null;
  private renderedDefinitionId = -1;

  ngAfterViewInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.stopPolling();
    this.closeStream();
    for (const ref of this.badgeRefs.values()) {
      ref.destroy();
    }
    this.badgeRefs.clear();
    for (const entry of this.endCheckRefs.values()) {
      entry.host.remove();
    }
    this.endCheckRefs.clear();
    this.overlays = null;
    if (this.popoverHideTimer !== null) {
      window.clearTimeout(this.popoverHideTimer);
    }
    this.modeler?.destroy();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');
    this.service.getInstance(this.instanceKey).subscribe({
      next: async (detail) => {
        this.instance.set(detail);
        this.liveTokens = detail.tokens;
        this.seedFromTokens(detail);
        this.log('Loaded instance state: ' + detail.status);
        this.loading.set(false);
        await this.loadAndRender(detail.definitionId);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Instance not found.');
      },
    });
  }

  statusClass(status?: CustomWfInstanceStatus): string {
    return STATUS_META[status ?? 'ACTIVE'] ?? 'running';
  }

  runningElements(detail: CustomWfInstanceDetail): string[] {
    return detail.tokens
      .filter((t) => t.state === 'ACTIVE' && this.isTaskToken(t))
      .map((t) => t.taskName || t.elementId);
  }

  /**
   * Aggregates the instance's tokens into an Operate-style Instance History:
   * one row per element with its start date, optional end date, and execution
   * count (number of tokens that traversed the element — >1 for parallel
   * branches/loops).
   */
  private buildInstanceHistory(): InstanceHistoryRow[] {
    const detail = this.instance();
    if (!detail) return [];
    const byElement = new Map<string, CustomWfToken[]>();
    for (const token of detail.tokens) {
      const list = byElement.get(token.elementId) ?? [];
      list.push(token);
      byElement.set(token.elementId, list);
    }
    return [...byElement.entries()]
      .map(([elementId, tokens]) => {
        const starts = tokens.map((t) => t.arrivedAt).sort();
        const ends = tokens
          .map((t) => t.completedAt)
          .filter((v): v is string => !!v)
          .sort();
        return {
          elementId,
          taskName: tokens[0]?.taskName || elementId,
          startedAt: starts[0] ?? '',
          endedAt: ends.length > 0 ? ends[ends.length - 1] : null,
          executionCount: tokens.length,
        };
      })
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }

  // --- Diagram zoom controls (Operate-style, to the right of the diagram) ---

  zoomIn(): void {
    const current = this.currentZoom();
    if (current != null) {
      this.canvas?.zoom?.(Math.min(current * 1.25, 4));
    }
  }

  zoomOut(): void {
    const current = this.currentZoom();
    if (current != null) {
      this.canvas?.zoom?.(Math.max(current / 1.25, 0.1));
    }
  }

  zoomReset(): void {
    this.canvas?.zoom?.('fit-viewport');
  }

  private currentZoom(): number | null {
    const z = this.canvas?.zoom?.();
    return typeof z === 'number' && Number.isFinite(z) ? z : null;
  }

  private seedFromTokens(detail: CustomWfInstanceDetail): void {
    const tokens = this.liveTokens ?? detail.tokens;
    // The green token is a task-side adornment: gateways/events that the engine
    // parks a token on never carry the badge/marker.
    const active = tokens
      .filter((t) => t.state === 'ACTIVE' && this.isTaskToken(t))
      .map((t) => t.elementId);
    this.activeElements.set(active);
    const activeSet = new Set(active);
    this.completedElements.set(
      tokens
        .filter((t) => t.state === 'COMPLETED' && !activeSet.has(t.elementId))
        .map((t) => t.elementId)
    );
    this.seedTravelledFlows(tokens);
  }

  /** Reconstructs the travelled (happy-path) flows from the token snapshots:
   *  every token's {@code branchId} is the sequence-flow id it entered on. */
  private seedTravelledFlows(tokens: CustomWfToken[]): void {
    for (const t of tokens) {
      if (t.branchId) {
        this.travelledFlows.add(t.branchId);
      }
    }
  }

  private async loadAndRender(definitionId: number): Promise<void> {
    this.xmlLoading.set(true);
    this.service.getDefinitionXml(definitionId).subscribe({
      next: async (detail) => {
        try {
          await this.renderBpmn(detail.bpmnXml, definitionId);
        } catch {
          this.snackBar.open('Could not render the BPMN diagram.', 'Close', { duration: 5000 });
        } finally {
          this.xmlLoading.set(false);
        }
        this.openStream();
        this.startPolling();
      },
      error: () => {
        this.xmlLoading.set(false);
        this.snackBar.open('Could not load the BPMN XML.', 'Close', { duration: 5000 });
        this.openStream();
      },
    });
  }

  private async renderBpmn(xml: string, definitionId: number): Promise<void> {
    const host = this.canvasHost().nativeElement;
    const { default: BpmnViewer } = await import('bpmn-js/lib/NavigatedViewer');
    if (this.modeler) {
      this.modeler.destroy();
    }
    const viewer = new BpmnViewer({ container: host }) as BpmnModelerLike;
    this.modeler = viewer;
    this.hoveredNode.set(null);
    await viewer.importXML(xml);
    this.renderedDefinitionId = definitionId;
    this.elementRegistry = viewer.get('elementRegistry') as typeof this.elementRegistry;
    this.canvas = viewer.get('canvas') as typeof this.canvas;
    this.overlays = viewer.get('overlays') as TokenBadgeOverlays;
    this.eventBus = viewer.get('eventBus') as typeof this.eventBus;
    this.attachOperateHover();
    this.markRestingBlack();
    this.canvas?.zoom?.('fit-viewport');
    this.applyMarkers();
  }

  /** Forces the default monochrome look: every element gets a solid black
   *  OUTLINE in its resting state (no body/fill changes — labels stay dark and
   *  readable). The active/completed markers override per element; connections
   *  and label boxes are left alone. */
  private markRestingBlack(): void {
    const reg = this.elementRegistry as unknown as {
      getAll(): Array<{ id: string; waypoints?: unknown; labelTarget?: unknown }>;
    };
    for (const el of reg.getAll()) {
      if (el.waypoints || el.labelTarget) continue;
      this.canvas?.addMarker?.(el.id, BLACK_MARKER);
    }
  }

  private stopPolling(): void {
    this.pollSeq += 1;
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private startPolling(): void {
    this.stopPolling();
    const seq = this.pollSeq;
    this.pollTimer = window.setInterval(() => {
      this.service.getInstance(this.instanceKey).subscribe({
        next: (detail) => {
          if (seq !== this.pollSeq) return;
          this.liveTokens = detail.tokens;
          this.applySseCompletionGuard();
          this.instance.set(detail);
          this.seedFromTokens(detail);
          this.applyMarkers();
        },
        error: () => {
          // transient fetch failure — keep the last known state until the next poll
        },
      });
    }, TOKEN_POLL_MS);
  }

  /**
   * Reconciling the SSE-merged live snapshot with an authoritative poll:
   * if an element was seen COMPLETED via SSE but the poll snapshot (taken
   * just before that transaction committed) still lists it ACTIVE, keep the
   * completion — otherwise the poll would roll the badge/marker back to a
   * green ACTIVE state that no longer exists. Entries are pruned once the
   * authoritative poll confirms the element has no ACTIVE token left (or a
   * later SSE ACTIVATED event cleared them).
   */
  private applySseCompletionGuard(): void {
    if (this.sseCompleted.size === 0 || !this.liveTokens) return;
    const raw = this.liveTokens;
    for (const elementId of [...this.sseCompleted.keys()]) {
      if (!raw.some((t) => t.elementId === elementId && t.state === 'ACTIVE')) {
        this.sseCompleted.delete(elementId);
      }
    }
    const overridden: string[] = [];
    const next = this.liveTokens.map((t) => {
      if (t.state === 'ACTIVE' && this.sseCompleted.has(t.elementId)) {
        overridden.push(t.elementId);
        return { ...t, state: 'COMPLETED' as const };
      }
      return t;
    });
    if (overridden.length > 0) {
      this.liveTokens = next;
    }
  }

  /**
   * Camunda Operate interactions: hovering a flow node the token has traversed
   * shows a hand cursor + a blue highlight and an Operate-style Details popover
   * (Flow Node / Instance Key / Execution Duration / Retries Left) with a "View"
   * link into the node's metadata page; hovering anything else shows a
   * not-allowed (prohibition) cursor; clicking a traversed node opens the same
   * metadata page.
   */
  private attachOperateHover(): void {
    if (!this.eventBus) return;
    this.eventBus.on('element.hover', (e) => {
      e.gfx.classList.remove('operate-active-hover', 'operate-not-allowed', 'operate-traversed-hover');
      if (this.isTraversedElement(e.element.id)) {
        e.gfx.classList.add('operate-traversed-hover');
        this.showNodePopover(e);
      } else {
        e.gfx.classList.add('operate-not-allowed');
        this.hidePopoverSoon();
      }
    });
    this.eventBus.on('element.out', (e) => {
      e.gfx.classList.remove('operate-active-hover', 'operate-not-allowed', 'operate-traversed-hover');
      this.hidePopoverSoon();
    });
    this.eventBus.on('element.click', (e) => {
      if (!this.isTraversedElement(e.element.id)) return;
      const token = this.latestTokenForElement(e.element.id);
      if (token) {
        void this.router.navigate([
          '/custom-workflow/processes',
          this.instanceKey,
          'flow-node',
          String(token.id),
        ]);
      }
    });
  }

  /** Flow nodes the token has actually traversed (active or completed). */
  private isTraversedElement(elementId: string): boolean {
    const active = new Set(this.activeElements());
    const completed = new Set(this.completedElements());
    return active.has(elementId) || completed.has(elementId);
  }

  private latestTokenForElement(elementId: string): CustomWfToken | undefined {
    const tokens = (this.liveTokens ?? this.instance()?.tokens ?? []).filter(
      (t) => t.elementId === elementId
    );
    return [...tokens].sort((a, b) => b.arrivedAt.localeCompare(a.arrivedAt))[0];
  }

  private showNodePopover(e: OperateHoverEvent): void {
    this.cancelPopoverHide();
    const token = this.latestTokenForElement(e.element.id);
    const el = this.elementRegistry?.get(e.element.id) as
      | { businessObject?: { name?: string } }
      | undefined;
    const name = el?.businessObject?.name || token?.taskName || e.element.id;
    this.hoveredNode.set({
      elementId: e.element.id,
      name,
      instanceKey: token ? String(token.id) : '',
      state: token?.state ?? 'ACTIVE',
      durationText: this.executionDuration(token),
      retriesLeft: '—',
      ...this.popoverPosition(e.gfx),
    });
  }

  private popoverPosition(gfx: SVGElement): { x: number; y: number } {
    const host = this.canvasHost().nativeElement;
    const hostRect = host.getBoundingClientRect();
    const rect = gfx.getBoundingClientRect();
    let x = rect.left - hostRect.left + rect.width + 10;
    if (x + 300 > hostRect.width) {
      x = Math.max(4, rect.left - hostRect.left - 300 - 10);
    }
    return { x, y: Math.max(4, rect.top - hostRect.top - 8) };
  }

  private executionDuration(token: CustomWfToken | undefined): string {
    if (!token || token.state !== 'COMPLETED' || !token.completedAt) return '—';
    const start = Date.parse(token.arrivedAt);
    const end = Date.parse(token.completedAt);
    if (Number.isNaN(start) || Number.isNaN(end)) return '—';
    const seconds = Math.max(1, Math.round((end - start) / 1000));
    if (seconds < 60) return seconds === 1 ? '1 second' : seconds + ' seconds';
    if (seconds < 3600) {
      const m = Math.floor(seconds / 60);
      return m === 1 ? '1 minute' : m + ' minutes';
    }
    if (seconds < 86400) {
      const h = Math.floor(seconds / 3600);
      return h === 1 ? '1 hour' : h + ' hours';
    }
    const d = Math.floor(seconds / 86400);
    return d === 1 ? '1 day' : d + ' days';
  }

  private hidePopoverSoon(): void {
    if (this.popoverHideTimer !== null) {
      window.clearTimeout(this.popoverHideTimer);
    }
    this.popoverHideTimer = window.setTimeout(() => this.hoveredNode.set(null), 180);
  }

  private cancelPopoverHide(): void {
    if (this.popoverHideTimer !== null) {
      window.clearTimeout(this.popoverHideTimer);
      this.popoverHideTimer = null;
    }
  }

  onPopoverEnter(): void {
    this.cancelPopoverHide();
  }

  onPopoverLeave(): void {
    this.hoveredNode.set(null);
  }

  openFlowNode(node: HoveredFlowNode): void {
    if (!node.instanceKey) return;
    void this.router.navigate([
      '/custom-workflow/processes',
      this.instanceKey,
      'flow-node',
      node.instanceKey,
    ]);
  }

  openTaskInTaskList(task: CustomWfTask): void {
    void this.router.navigate(['/tasks', String(task.id)]);
  }

  /** Number of ACTIVE tokens currently parked on the element (Operate shows this in the token). */
  private activeTokenCountFor(elementId: string): number {
    const tokens = this.liveTokens ?? this.instance()?.tokens ?? [];
    return tokens.filter((t) => t.elementId === elementId && t.state === 'ACTIVE').length;
  }

  /**
   * Operate-style pill token badge pinned to an active element via the
   * bpmn-js overlays API: green pill + white record icon + active-token count,
   * anchored at the element's bottom-left corner (straddling the border).
   */
  private addOperateBadge(elementId: string): void {
    if (!this.overlays || !this.isTaskElement(elementId)) return;
    const count = this.activeTokenCountFor(elementId);
    if (count <= 0) {
      this.clearOperateBadge(elementId);
      return;
    }
    const existing = this.badgeRefs.get(elementId);
    if (existing) {
      existing.setInput('tokenCount', count);
      existing.changeDetectorRef.detectChanges();
      return;
    }
    const host = document.createElement('div');
    host.className = 'token-badge--static';
    const ref = createComponent(ProcessTokenBadgeComponent, {
      environmentInjector: this.environmentInjector,
      hostElement: host,
    });
    ref.setInput('tokenCount', count);
    ref.setInput('icon', true);
    ref.changeDetectorRef.detectChanges();
    this.badgeRefs.set(elementId, ref);
    this.overlays.add(elementId, {
      id: `token-badge-${elementId}`,
      position: { bottom: -10, left: -10 },
      scale: { min: 1, max: 1 },
      html: host,
    });
  }

  private clearOperateBadge(elementId: string): void {
    this.overlays?.remove(`token-badge-${elementId}`);
    const ref = this.badgeRefs.get(elementId);
    if (ref) {
      ref.destroy();
      this.badgeRefs.delete(elementId);
    }
  }

  /** Diff-based sync: drop badges whose element is no longer active, then
   *  add-or-update the rest in place (no destroy/recreate → no flicker). */
  private syncOperateBadges(): void {
    const active = new Set(this.activeElements().filter((id) => this.isTaskElement(id)));
    for (const elementId of [...this.badgeRefs.keys()]) {
      if (!active.has(elementId)) {
        this.clearOperateBadge(elementId);
      }
    }
    for (const elementId of active) {
      this.addOperateBadge(elementId);
    }
  }

  // --- End-event completion check (a right/tick symbol pinned to the end event) ---

  private readonly endCheckRefs = new Map<string, { host: HTMLElement; overlayId: string }>();

  /** Pins a ✓ overlay to every EndEvent the instance has actually reached. */
  private syncEndChecks(): void {
    if (!this.elementRegistry) return;
    const reg = this.elementRegistry as unknown as {
      getAll(): Array<{ id: string; businessObject?: { $type?: string } }>;
    };
    const completed = new Set(
      this.liveTokens?.filter((t) => t.state === 'COMPLETED').map((t) => t.elementId) ?? []
    );
    for (const el of reg.getAll()) {
      if (el.businessObject?.$type !== 'bpmn:EndEvent') continue;
      if (completed.has(el.id)) {
        this.addEndCheck(el.id);
      } else {
        this.removeEndCheck(el.id);
      }
    }
  }

  private addEndCheck(elementId: string): void {
    if (!this.overlays || this.endCheckRefs.has(elementId)) return;
    const host = document.createElement('div');
    host.className = 'operate-end-check';
    host.textContent = '✓';
    const overlayId = `end-check-${elementId}`;
    this.overlays.add(elementId, {
      id: overlayId,
      // Centered over the 36x36 end-event circle (overlay div is 20x20).
      position: { bottom: 8, left: 8 },
      scale: { min: 1, max: 1 },
      html: host,
    });
    this.endCheckRefs.set(elementId, { host, overlayId });
  }

  private removeEndCheck(elementId: string): void {
    const entry = this.endCheckRefs.get(elementId);
    if (!entry) return;
    this.overlays?.remove(entry.overlayId);
    entry.host.remove();
    this.endCheckRefs.delete(elementId);
  }

  /** True when the rendered element is a BPMN Task (user/service/receive…), the
   *  only shapes that ever carry the green token. */
  private isTaskElement(elementId: string): boolean {
    const el = this.elementRegistry?.get(elementId) as
      | { businessObject?: { $type?: string } }
      | undefined;
    return (el?.businessObject?.$type ?? '').endsWith('Task');
  }

  /** Engine-token variant of the same filter (usable before the diagram renders). */
  private isTaskToken(token: { elementType?: string }): boolean {
    return !!token.elementType && token.elementType.endsWith('TASK');
  }

  private applyMarkers(): void {
    if (!this.elementRegistry || !this.canvas) return;
    // Authoritative reconciliation: on every poll/refresh the markers must match
    // the current token state EXACTLY — any stale marker left behind by a missed
    // SSE event (e.g. a completed task still wearing the green active outline)
    // is removed here, so the diagram never drifts from a fresh load.
    const active = new Set(this.activeElements());
    const completed = new Set(this.completedElements());
    const flows = this.travelledFlows;
    const reg = this.elementRegistry as unknown as { getAll(): Array<{ id: string }> };
    for (const el of reg.getAll()) {
      const id = el.id;
      const isActive = active.has(id) && this.isTaskElement(id);
      const isCompleted = completed.has(id);
      const isFlow = flows.has(id);
      if (isActive) {
        this.canvas.removeMarker?.(id, COMPLETED_MARKER);
        this.canvas.addMarker?.(id, ACTIVE_MARKER);
      } else {
        this.canvas.removeMarker?.(id, ACTIVE_MARKER);
      }
      if (isCompleted) {
        this.canvas.addMarker?.(id, COMPLETED_MARKER);
      } else {
        this.canvas.removeMarker?.(id, COMPLETED_MARKER);
      }
      if (isFlow) {
        this.canvas.addMarker?.(id, FLOW_COMPLETED_MARKER);
      } else {
        this.canvas.removeMarker?.(id, FLOW_COMPLETED_MARKER);
      }
    }
    this.syncOperateBadges();
    this.syncEndChecks();
  }

  private openStream(): void {
    this.closeStream();
    this.eventSource = this.service.streamInstanceEvents(this.instanceKey);
    this.eventSource.addEventListener('token', (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as CustomWfTokenEvent;
        this.handleTokenEvent(parsed);
      } catch {
        // ignore malformed SSE frames
      }
    });
    this.eventSource.addEventListener('instance', (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as CustomWfInstanceEvent;
        this.handleInstanceEvent(parsed);
      } catch {
        // ignore malformed SSE frames
      }
    });
  }

  private handleTokenEvent(event: CustomWfTokenEvent): void {
    this.eventLog.update((log) => [...log, `Token ${event.transition} ${event.elementId}`]);
    if (!this.canvas || !this.elementRegistry) return;

    if (event.transition === 'ACTIVATED') {
      this.sseCompleted.delete(event.elementId);
      const source = this.pendingTokenSource;
      this.pendingTokenSource = null;
      if (source && source !== event.elementId) {
        this.animateProgression(source, event.elementId);
      }
      this.mergeLiveToken(event, 'ACTIVE');
      // Only tasks get the green token — gateways/events pass through without adornment.
      if (!this.isTaskElement(event.elementId)) return;
      if (this.elementRegistry.get(event.elementId)) {
        this.canvas.removeMarker?.(event.elementId, COMPLETED_MARKER);
        this.canvas.addMarker?.(event.elementId, ACTIVE_MARKER);
      }
      this.activeElements.update((list) =>
        list.includes(event.elementId) ? list : [...list, event.elementId]
      );
      this.completedElements.update((list) => list.filter((id) => id !== event.elementId));
      this.addOperateBadge(event.elementId);
    } else if (event.transition === 'COMPLETED') {
      this.pendingTokenSource = event.elementId;
      this.mergeLiveToken(event, 'COMPLETED');
      this.sseCompleted.set(event.elementId, event.at);
      this.refreshOperateBadge(event.elementId);
      if (this.elementRegistry.get(event.elementId)) {
        this.canvas.removeMarker?.(event.elementId, ACTIVE_MARKER);
        this.canvas.addMarker?.(event.elementId, COMPLETED_MARKER);
      }
      if (this.activeTokenCountFor(event.elementId) === 0) {
        this.activeElements.update((list) => list.filter((id) => id !== event.elementId));
      }
      this.completedElements.update((list) =>
        list.includes(event.elementId) ? list : [...list, event.elementId]
      );
      this.syncEndChecks();
    } else if (event.transition === 'CANCELED') {
      this.pendingTokenSource = null;
      this.mergeLiveToken(event, 'CANCELED');
      this.refreshOperateBadge(event.elementId);
      if (this.elementRegistry.get(event.elementId) && this.activeTokenCountFor(event.elementId) === 0) {
        this.canvas.removeMarker?.(event.elementId, ACTIVE_MARKER);
      }
      if (this.activeTokenCountFor(event.elementId) === 0) {
        this.activeElements.update((list) => list.filter((id) => id !== event.elementId));
      }
    }
  }

  /**
   * Keeps `liveTokens` in sync between authoritative polls so badge counts
   * rendered right after an SSE event are never stale/zero. Events carry no
   * token id, so ACTIVATED appends a synthetic entry — but only when the
   * element has no ACTIVE entry yet, so it never double-counts a token that
   * an intervening `refresh()`/poll already recorded. COMPLETED/CANCELED
   * flip one matching ACTIVE entry (multi-token elements stay accurate).
   */
  private mergeLiveToken(event: CustomWfTokenEvent, state: CustomWfTokenState): void {
    const list = this.liveTokens ?? [];
    if (state === 'ACTIVE') {
      const hasActive = list.some((t) => t.elementId === event.elementId && t.state === 'ACTIVE');
      if (!hasActive) {
        this.liveTokens = [
          ...list,
          {
            id: -(list.length + 1),
            elementId: event.elementId,
            elementType: event.elementType,
            taskName: '',
            state: 'ACTIVE',
            branchId: '',
            arrivedAt: event.at,
            completedAt: null,
          },
        ];
      }
      return;
    }
    const idx = list.findIndex((t) => t.elementId === event.elementId && t.state === 'ACTIVE');
    if (idx === -1) return;
    const next = [...list];
    next[idx] = { ...next[idx], state, completedAt: event.at };
    this.liveTokens = next;
  }

  /** Re-adds the badge if ACTIVE tokens remain on the element (parallel
   *  branches), otherwise removes it. */
  private refreshOperateBadge(elementId: string): void {
    if (this.activeTokenCountFor(elementId) > 0) {
      this.addOperateBadge(elementId);
    } else {
      this.clearOperateBadge(elementId);
    }
  }

  private handleInstanceEvent(event: CustomWfInstanceEvent): void {
    this.log(`Instance ${event.transition} ➜ ${event.toStatus}`);
    this.instance.update((cur) => (cur ? { ...cur, status: event.toStatus } : cur));
    if (event.transition === 'INCIDENT' && event.message) {
      this.instance.update((cur) =>
        cur
          ? { ...cur, incidentElementId: event.elementId, incidentMessage: event.message }
          : cur
      );
    }
    if (event.transition === 'COMPLETED' || event.transition === 'TERMINATED' || event.transition === 'CANCELED') {
      this.pendingTokenSource = null;
    }
  }

  /**
   * Operate-style progress: a green token glides along the sequence flow from
   * the just-completed element to the newly-activated one, leaving the
   * traversed connection marked so the travelled path stays visible.
   */
  private animateProgression(fromId: string, toId: string): void {
    const conn = this.findConnection(fromId, toId);
    if (!conn?.waypoints?.length) return;
    if (!this.travelledFlows.has(conn.id)) {
      this.travelledFlows.add(conn.id);
      this.canvas?.addMarker?.(conn.id, FLOW_COMPLETED_MARKER);
    }
    this.spawnGlidingDot(this.waypointsToPath(conn.waypoints));
  }

  private findConnection(
    fromId: string,
    toId: string
  ): {
    id: string;
    waypoints?: Array<{ x: number; y: number }>;
  } | null {
    if (!this.elementRegistry) return null;
    const reg = this.elementRegistry as unknown as {
      getAll(): Array<{
        id: string;
        waypoints?: Array<{ x: number; y: number }>;
        businessObject?: { $type?: string; sourceRef?: { id: string }; targetRef?: { id: string } };
      }>;
    };
    return (
      reg
        .getAll()
        .find(
          (el) =>
            !!el.waypoints?.length &&
            el.businessObject?.$type === 'bpmn:SequenceFlow' &&
            el.businessObject.sourceRef?.id === fromId &&
            el.businessObject.targetRef?.id === toId
        ) ?? null
    );
  }

  private waypointsToPath(points: Array<{ x: number; y: number }>): string {
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${Math.round(p.x)} ${Math.round(p.y)}`).join(' ');
  }

  private spawnGlidingDot(d: string): void {
    const host = this.canvasHost().nativeElement;
    const svg = host.querySelector('svg');
    const viewport = svg?.querySelector('.djs-viewport');
    if (!viewport) return;
    const NS = 'http://www.w3.org/2000/svg';
    const group = document.createElementNS(NS, 'g');
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '8');
    dot.setAttribute('fill', '#1a7f4b');
    dot.setAttribute('opacity', '0.85');
    dot.setAttribute('stroke', '#ffffff');
    dot.setAttribute('stroke-width', '2');
    group.appendChild(dot);
    group.classList.add('token-glide-dot');
    const style = group.style as unknown as Record<string, string>;
    style['offsetPath'] = `path('${d}')`;
    style['offsetRotate'] = '0deg';
    viewport.appendChild(group);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      group.remove();
    };
    const anim = group.animate(
      [{ offsetDistance: '0%' }, { offsetDistance: '100%' }],
      { duration: 900, easing: 'ease-in-out', fill: 'forwards' }
    );
    anim.onfinish = finish;
    window.setTimeout(finish, 1600);
  }

  private log(line: string): void {
    this.eventLog.update((log) => [...log, line]);
  }

  private closeStream(): void {
    this.eventSource?.close();
    this.eventSource = null;
  }

  async runAction(action: 'suspend' | 'resume' | 'cancel' | 'terminate' | 'resolve-incident'): Promise<void> {
    this.actionBusy.set(action);
    try {
      const opts: Record<string, () => import('rxjs').Observable<CustomWfInstanceRow>> = {
        suspend: () => this.service.suspendInstance(this.instanceKey),
        resume: () => this.service.resumeInstance(this.instanceKey),
        cancel: () => this.service.cancelInstance(this.instanceKey),
        terminate: () => this.service.terminateInstance(this.instanceKey),
        'resolve-incident': () => this.service.resolveIncident(this.instanceKey),
      };
      opts[action]().subscribe({
        next: (res) => {
          this.instance.update((cur) => (cur ? { ...cur, status: res.status } : cur));
          this.snackBar.open(`Instance ${res.status.toLowerCase()}`, 'Close', { duration: 3000 });
        },
        error: (err) => {
          this.snackBar.open(err?.error?.error ?? 'Action failed', 'Close', { duration: 5000 });
        },
        complete: () => this.actionBusy.set(null),
      });
    } catch {
      this.actionBusy.set(null);
    }
  }

  gatewayVars(task: CustomWfTask): string[] {
    return TASK_GATEWAY_VARS[task.elementId] ?? [];
  }

  isGatewayVarChecked(task: CustomWfTask, name: string): boolean {
    return this.gatewayVarState.get(task.id)?.[name] ?? true;
  }

  setGatewayVar(task: CustomWfTask, name: string, checked: boolean): void {
    const current = { ...(this.gatewayVarState.get(task.id) ?? {}) };
    current[name] = checked;
    this.gatewayVarState.set(task.id, current);
  }

  extraJsonFor(taskId: number): string {
    return this.taskExtraJson().get(taskId) ?? '';
  }

  updateExtraJson(taskId: number, value: string): void {
    this.taskExtraJson.update((m) => new Map(m).set(taskId, value));
  }

  canActOnTask(task: CustomWfTask): boolean {
    const user = this.authService.currentUser();
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    if (!task.candidateGroups) return true;
    const groups = task.candidateGroups.split(',').map((g) => g.trim());
    return user.workflowRoles.some((r) => groups.includes(r));
  }

  /** Builds the completion variables from the gateway toggles + optional JSON. */
  private buildVariables(task: CustomWfTask): Record<string, unknown> {
    const vars: Record<string, unknown> = {};
    for (const name of this.gatewayVars(task)) {
      vars[name] = this.isGatewayVarChecked(task, name);
    }
    const extra = this.extraJsonFor(task.id);
    if (extra.trim()) {
      const parsed = JSON.parse(extra) as Record<string, unknown>;
      Object.assign(vars, parsed);
    }
    return vars;
  }

  /**
   * Claims the task if it is still unclaimed, then completes it with the chosen
   * gateway variables so the token advances to the next element.
   */
  completeActive(task: CustomWfTask): void {
    let vars: Record<string, unknown>;
    try {
      vars = this.buildVariables(task);
    } catch {
      this.snackBar.open('Extra variables are not valid JSON.', 'Close', { duration: 4000 });
      return;
    }
    this.completeBusy.set(true);
    const op =
      task.state === 'CREATED'
        ? this.service
            .claimTask(task.id, this.authService.currentUser()?.username ?? 'system')
            .pipe(concatMap(() => this.service.completeTask(task.id, vars)))
        : this.service.completeTask(task.id, vars);
    op.subscribe({
      next: (res) => {
        this.completeBusy.set(false);
        this.refresh();
        this.snackBar.open(`Task completed · instance now ${res.status}`, 'Close', { duration: 3000 });
      },
      error: (err) => {
        this.completeBusy.set(false);
        this.snackBar.open(err?.error?.error ?? 'Complete failed', 'Close', { duration: 5000 });
      },
    });
  }

  refresh(): void {
    this.service.getInstance(this.instanceKey).subscribe((detail) => {
      this.instance.set(detail);
      this.liveTokens = detail.tokens;
      this.applySseCompletionGuard();
      this.seedFromTokens(detail);
      this.applyMarkers();
    });
  }
}
