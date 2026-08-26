import {
  Component,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { WorkflowService, WorkflowDiagramResponse } from '../../../core/services/workflow.service';

@Component({
  selector: 'app-bpmn-viewer',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  templateUrl: './bpmn-viewer.component.html',
  styleUrls: ['./bpmn-viewer.component.scss'],
})
export class BpmnViewerComponent implements OnInit, OnDestroy {
  readonly applicationNumber = input.required<string>();

  readonly diagramContainer = viewChild<ElementRef<HTMLDivElement>>('diagramContainer');

  private readonly workflowService = inject(WorkflowService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly diagramData = signal<WorkflowDiagramResponse | null>(null);

  private viewer: any = null;

  constructor() {
    effect(() => {
      const el = this.diagramContainer();
      if (el && this.diagramData()) {
        this.renderDiagram();
      }
    });
  }

  ngOnInit(): void {
    this.loadDiagram();
  }

  ngOnDestroy(): void {
    this.destroyViewer();
  }

  loadDiagram(): void {
    this.loading.set(true);
    this.error.set('');

    this.workflowService.getWorkflowDiagram(this.applicationNumber()).subscribe({
      next: (data) => {
        this.diagramData.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load workflow diagram.');
        this.loading.set(false);
      },
    });
  }

  get operateUrl(): string {
    const data = this.diagramData();
    if (!data?.processInstanceKey) return '';
    return `http://localhost:8082/operate/processes/${data.processInstanceKey}`;
  }

  private async renderDiagram(): Promise<void> {
    const data = this.diagramData();
    const container = this.diagramContainer()?.nativeElement;
    if (!data?.bpmnXml || !container) return;

    this.destroyViewer();

    try {
      const { default: BpmnJS } = await import('bpmn-js');

      this.viewer = new BpmnJS({ container });
      await this.viewer.importXML(data.bpmnXml);

      const canvas = this.viewer.get('canvas');
      canvas.zoom('fit-viewport');

      if (data.tasks?.length) {
        this.applyOverlays(data);
      }
    } catch (err) {
      console.error('Failed to render BPMN diagram', err);
      this.error.set('Failed to render workflow diagram.');
    }
  }

  private applyOverlays(data: WorkflowDiagramResponse): void {
    const overlays = this.viewer.get('overlays');
    const elementRegistry = this.viewer.get('elementRegistry');

    for (const task of data.tasks) {
      const element = elementRegistry.get(task.elementId);
      if (!element) continue;

      let color = '#90A4AE';
      let label = task.state;
      let icon = '⏳';

      switch (task.state) {
        case 'CREATED':
          color = '#1565C0';
          label = 'Pending';
          icon = '🔵';
          break;
        case 'COMPLETED':
          color = '#4CAF50';
          label = 'Completed';
          icon = '✅';
          break;
        case 'ASSIGNED':
          color = '#FF9800';
          label = 'In Progress';
          icon = '🟠';
          break;
        case 'CANCELED':
          color = '#f44336';
          label = 'Cancelled';
          icon = '🔴';
          break;
      }

      overlays.add(task.elementId, {
        position: { bottom: -5, right: 0 },
        html: `<div style="
          background: ${color};
          color: white;
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-family: Arial, sans-serif;
          white-space: nowrap;
          box-shadow: 0 1px 3px rgba(0,0,0,0.3);
        ">${icon} ${label}</div>`,
      });
    }
  }

  private destroyViewer(): void {
    if (this.viewer) {
      this.viewer.destroy();
      this.viewer = null;
    }
  }

  zoomIn(): void {
    const canvas = this.viewer?.get('canvas');
    canvas?.zoom(canvas.zoom() * 1.2);
  }

  zoomOut(): void {
    const canvas = this.viewer?.get('canvas');
    canvas?.zoom(canvas.zoom() / 1.2);
  }

  fitViewport(): void {
    const canvas = this.viewer?.get('canvas');
    canvas?.zoom('fit-viewport');
  }
}
