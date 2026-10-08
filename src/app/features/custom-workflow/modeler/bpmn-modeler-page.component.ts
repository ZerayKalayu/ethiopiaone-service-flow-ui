import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnInit, ViewChild } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { MatSnackBar, MatSnackBarModule } from "@angular/material/snack-bar";
import { MatTabsModule } from "@angular/material/tabs";
import { BpmnCanvasComponent } from "./bpmn-canvas.component";
import { ModelerToolbarComponent } from "./modeler-toolbar.component";
import { PropertiesPanelComponent } from "./properties-panel.component";
import { SimulationPanelComponent } from "./simulation-panel.component";
import { CustomWorkflowService } from "../../../core/services/custom-workflow.service";
import { CustomWfDefinitionDetail } from "../../../core/models/custom-workflow.model";

/**
 * EthiopiaOne custom-engine modeler page. Owns a bpmn-js Modeler lifecycle
 * and composes the toolbar (name/zoom/import/export/save/deploy), the BPMN
 * canvas, a lightweight properties panel (plain bpmn + `ethio:*` extension
 * attributes) and a token-simulation panel. Drafts are persisted to the
 * backend via the custom workflow API (PUT save draft / POST deploy), not
 * kept in-memory.
 */
@Component({
  selector: "app-bpmn-modeler-page",
  standalone: true,
  imports: [
    CommonModule,
    MatSnackBarModule,
    MatTabsModule,
    BpmnCanvasComponent,
    ModelerToolbarComponent,
    PropertiesPanelComponent,
    SimulationPanelComponent,
  ],
  template: `
    <ng-container *ngIf="definition as def">
      <app-modeler-toolbar
        [name]="def.name ?? def.definitionKey"
        [version]="def.version ?? 0"
        [deployed]="def.deployed ?? false"
        (nameChange)="onNameChange($event)"
        (back)="goBack()"
        (undo)="undo()"
        (redo)="redo()"
        (zoomIn)="zoom(1)"
        (zoomOut)="zoom(-1)"
        (zoomReset)="zoomReset()"
        (importFile)="fileInput.click()"
        (exportXml)="downloadXml()"
        (exportSvg)="downloadSvg()"
        (save)="saveDraft()"
        (deploy)="deployDefinition()"
      ></app-modeler-toolbar>

      <input #fileInput type="file" accept=".bpmn,.xml" hidden (change)="onImportFile($event)" />

      <div class="layout">
        <main class="canvas-pane">
          <app-bpmn-canvas
            [initialXml]="def.bpmnXml"
            (modelerReady)="onModelerReady($event)"
            (selectionChanged)="onSelectionChanged($event)"
            (diagramChanged)="onDiagramChanged()"
            (importError)="onImportError($event)"
          ></app-bpmn-canvas>
        </main>

        <aside class="side-pane">
          <mat-tab-group animationDuration="150ms">
            <mat-tab label="Properties">
              <app-properties-panel [modeler]="modeler" [element]="selectedElement"></app-properties-panel>
            </mat-tab>
            <mat-tab label="Run">
              <app-simulation-panel [modeler]="modeler" [definitionId]="def.bpmnProcessId ?? def.definitionKey"></app-simulation-panel>
            </mat-tab>
          </mat-tab-group>
        </aside>
      </div>
    </ng-container>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100vh;
      }
      .layout {
        flex: 1 1 auto;
        min-height: 0;
        display: grid;
        grid-template-columns: 1fr 340px;
      }
      .canvas-pane {
        min-width: 0;
        background: #f0f1f5;
      }
      .side-pane {
        border-left: 1px solid rgba(0, 0, 0, 0.1);
        background: #fafafa;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      ::ng-deep .side-pane .mat-mdc-tab-body-wrapper {
        flex: 1 1 auto;
      }
    `,
  ],
})
export class BpmnModelerPageComponent implements OnInit {
  @ViewChild("fileInput") fileInputRef?: ElementRef<HTMLInputElement>;

  definition: CustomWfDefinitionDetail | null = null;
  modeler: any;
  selectedElement: any = null;
  definitionId = "";

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly engine: CustomWorkflowService,
    private readonly snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get("id"));
    if (!id) {
      this.snackBar.open("That process definition no longer exists.", "Dismiss", {
        duration: 3000,
      });
      this.router.navigate(["/"]);
      return;
    }
    this.engine.getDefinition(id).subscribe((def) => {
      this.definition = def;
      this.definitionId = def.bpmnProcessId ?? def.definitionKey;
    });
  }

  onModelerReady(modeler: any): void {
    this.modeler = modeler;
    const rootElement = modeler.get("canvas").getRootElement();
    this.selectedElement = rootElement;
  }

  onSelectionChanged(selection: any[]): void {
    if (selection.length > 0) {
      this.selectedElement = selection[0];
    } else if (this.modeler) {
      this.selectedElement = this.modeler.get("canvas").getRootElement();
    }
  }

  onDiagramChanged(): void {
    // Diagram edited - nothing persisted automatically; user saves explicitly
    // via "Save Draft" / "Deploy", mirroring Camunda Modeler's workflow.
  }

  onImportError(message: string): void {
    this.snackBar.open(`Could not load diagram: ${message}`, "Dismiss", { duration: 4000 });
  }

  onNameChange(name: string): void {
    if (!this.definition) return;
    this.definition = { ...this.definition, name };
  }

  goBack(): void {
    this.router.navigate(["/custom-workflow/definitions"]);
  }

  undo(): void {
    this.modeler?.get("commandStack").undo();
  }

  redo(): void {
    this.modeler?.get("commandStack").redo();
  }

  zoom(direction: 1 | -1): void {
    const canvas = this.modeler?.get("canvas");
    if (!canvas) return;
    const current = canvas.zoom();
    canvas.zoom(Math.max(0.2, current + direction * 0.1));
  }

  zoomReset(): void {
    this.modeler?.get("canvas").zoom("fit-viewport");
  }

  async saveDraft(): Promise<void> {
    const definition = this.definition;
    if (!definition || !this.modeler) return;
    try {
      const { xml } = await this.modeler.saveXML({ format: true });
      this.engine
        .saveDraft(definition.id, { name: definition.name ?? definition.definitionKey, bpmnXml: xml })
        .subscribe(() => {
          this.definition = { ...definition, deployed: false };
          this.snackBar.open("Draft saved.", "Dismiss", { duration: 2000 });
        });
    } catch (err) {
      console.error(err);
      this.snackBar.open("Could not save the diagram.", "Dismiss", { duration: 3000 });
    }
  }

  async deployDefinition(): Promise<void> {
    const definition = this.definition;
    if (!definition || !this.modeler) return;
    try {
      const { xml } = await this.modeler.saveXML({ format: true });
      this.engine
        .deployDefinition({
          definitionKey: definition.bpmnProcessId,
          name: definition.name ?? definition.definitionKey,
          bpmnXml: xml,
        })
        .subscribe((res) => {
          this.definition = { ...definition, version: res.version, deployed: true };
          this.snackBar.open(`Deployed as v${res.version}.`, "Dismiss", { duration: 2500 });
        });
    } catch (err) {
      console.error(err);
      this.snackBar.open("Deployment failed - check the diagram for errors.", "Dismiss", {
        duration: 3500,
      });
    }
  }

  async downloadXml(): Promise<void> {
    if (!this.modeler) return;
    const { xml } = await this.modeler.saveXML({ format: true });
    downloadFile(`${this.definition?.bpmnProcessId ?? this.definition?.definitionKey ?? "process"}.bpmn`, xml, "application/xml");
  }

  async downloadSvg(): Promise<void> {
    if (!this.modeler || !this.definition) return;
    const { svg } = await this.modeler.saveSVG();
    downloadFile(`${this.definition.bpmnProcessId ?? this.definition.definitionKey}.svg`, svg, "image/svg+xml");
  }

  onImportFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.modeler) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const xml = reader.result as string;
      try {
        const result = await this.modeler.importXML(xml);
        if (result.warnings?.length) {
          console.warn("Import warnings:", result.warnings);
        }
        this.modeler.get("canvas").zoom("fit-viewport");
        this.snackBar.open(`Imported "${file.name}".`, "Dismiss", { duration: 2500 });
      } catch (err) {
        console.error(err);
        this.snackBar.open("That file is not a valid BPMN 2.0 diagram.", "Dismiss", {
          duration: 3500,
        });
      }
    };
    reader.readAsText(file);
    input.value = "";
  }
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}