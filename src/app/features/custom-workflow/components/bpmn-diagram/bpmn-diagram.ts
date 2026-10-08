import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  viewChild,
} from '@angular/core';

type BpmnViewerLike = {
  importXML(xml: string): Promise<{ warnings: unknown[] }>;
  get(name: string): unknown;
  destroy(): void;
};

/**
 * Read-only BPMN renderer built on bpmn-js NavigatedViewer. Used by the
 * Operate-style Processes page to preview a deployed definition's diagram.
 * bpmn-js is imported dynamically so it never lands in the eager bundle.
 */
@Component({
  selector: 'app-bpmn-diagram',
  standalone: true,
  template: `<div #canvasHost class="bpmn-diagram"></div>`,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        height: 100%;
      }
      .bpmn-diagram {
        width: 100%;
        height: 100%;
        min-height: 260px;
        background: #fbfbfc;
      }
      :host ::ng-deep .bjs-powered-by {
        display: none !important;
      }
    `,
  ],
})
export class BpmnDiagramComponent implements AfterViewInit, OnDestroy {
  /** The BPMN XML to render (DI-augmented, so it always has a diagram section). */
  readonly xml = input('');

  private readonly canvasHost = viewChild.required<ElementRef<HTMLDivElement>>('canvasHost');
  private viewer: BpmnViewerLike | null = null;
  private ready = false;
  private rendering = false;

  constructor() {
    effect(() => {
      const xml = this.xml();
      if (this.ready && xml) {
        void this.render(xml);
      }
    });
  }

  ngAfterViewInit(): void {
    this.ready = true;
    const xml = this.xml();
    if (xml) {
      void this.render(xml);
    }
  }

  ngOnDestroy(): void {
    this.viewer?.destroy();
  }

  private async render(xml: string): Promise<void> {
    if (this.rendering) {
      return;
    }
    this.rendering = true;
    try {
      const { default: NavigatedViewer } = await import('bpmn-js/lib/NavigatedViewer');
      if (this.viewer) {
        this.viewer.destroy();
      }
      const host = this.canvasHost().nativeElement;
      const viewer = new NavigatedViewer({ container: host }) as BpmnViewerLike;
      this.viewer = viewer;
      await viewer.importXML(xml);
      const canvas = viewer.get('canvas') as { zoom?(...args: unknown[]): unknown };
      canvas.zoom?.('fit-viewport');
    } catch {
      // Malformed XML: leave the last good render in place.
    } finally {
      this.rendering = false;
    }
  }
}
