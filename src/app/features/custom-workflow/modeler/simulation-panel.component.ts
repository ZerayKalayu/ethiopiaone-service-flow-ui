import { CommonModule } from "@angular/common";
import {
  Component,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
} from "@angular/core";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatTooltipModule } from "@angular/material/tooltip";
import { BpmnSimulationService } from "./bpmn-simulation.service";

/**
 * Side panel for running a lightweight simulation of the currently
 * open BPMN diagram.
 *
 * The simulation does not modify the BPMN model. It only walks the
 * control-flow graph maintained by BpmnSimulationService and paints
 * the currently active element(s) using the `token-active` marker.
 */
@Component({
  selector: "app-simulation-panel",
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  providers: [BpmnSimulationService],
  template: `
    <div class="panel">
      <h3 class="title">
        <mat-icon>play_circle</mat-icon>
        <span>Simulate</span>
      </h3>

      <p class="hint">
        Drive the EthiopiaOne custom engine's token view without leaving the
        modeler: start a token at the start event, step it across the sequence
        flows, and watch gateways behave as parallel/any-outgoing gates.
        No variables are evaluated - every outgoing flow is taken.
      </p>

      <div class="actions">
        <button
          mat-raised-button
          color="primary"
          type="button"
          (click)="start()"
          [disabled]="sim.isRunning()"
        >
          <mat-icon>play_arrow</mat-icon>
          Start
        </button>

        <button
          mat-stroked-button
          type="button"
          (click)="step()"
          [disabled]="!sim.isRunning()"
        >
          <mat-icon>skip_next</mat-icon>
          Step
        </button>

        <button
          mat-stroked-button
          type="button"
          (click)="reset()"
        >
          <mat-icon>replay</mat-icon>
          Reset
        </button>
      </div>

      <ng-container *ngIf="sim.state() as state">
        <div class="instance">
          <span
            class="badge"
            [class.done]="state.status === 'completed'"
          >
            {{ state.status }}
          </span>

          <span class="key">
            {{ state.instanceId }}
          </span>
        </div>

        <div
          class="log"
          *ngIf="state.log?.length"
        >
          <div
            class="entry"
            *ngFor="let entry of state.log.slice().reverse()"
          >
            <span class="time">
              {{ entry.timestamp | date: "HH:mm:ss" }}
            </span>

            <span class="text">
              {{ entry.message }}
            </span>
          </div>
        </div>
      </ng-container>

      <div
        class="empty"
        *ngIf="!sim.state()"
      >
        Nothing running yet. Hit "Start" to place a token on the diagram.
      </div>
    </div>
  `,

  styles: [
    `
      .panel {
        padding: 16px;
      }

      .title {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 600;
      }

      .hint {
        margin: 0 0 12px;
        color: #777;
        font-size: 12px;
        line-height: 1.5;
      }

      .actions {
        display: flex;
        gap: 8px;
        margin-bottom: 12px;
      }

      .instance {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 10px;
      }

      .badge {
        padding: 2px 8px;
        border-radius: 10px;
        background: #eee;
        color: #555;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }

      .badge.done {
        background: #e8f5e9;
        color: #2e7d32;
      }

      .key {
        color: #999;
        font-size: 11px;
      }

      .log {
        max-height: 240px;
        overflow-y: auto;
        padding: 8px;
        border-radius: 6px;
        background: #fafafa;
        font-family: "Roboto Mono", monospace;
        font-size: 12px;
      }

      .entry {
        display: flex;
        gap: 8px;
        padding: 3px 0;
        border-bottom: 1px dashed #e0e0e0;
      }

      .entry:last-child {
        border-bottom: none;
      }

      .time {
        flex: 0 0 auto;
        color: #999;
      }

      .text {
        min-width: 0;
        overflow-wrap: anywhere;
      }

      .empty {
        margin-top: 8px;
        color: #777;
        font-size: 13px;
        line-height: 1.5;
      }
    `,
  ],
})
export class SimulationPanelComponent implements OnChanges, OnDestroy {
  @Input() modeler: any;
  @Input() definitionId = "";

  private previousActive: string[] = [];

  constructor(readonly sim: BpmnSimulationService) {}

  // ---------------------------------------------------------------------------
  // Angular lifecycle
  // ---------------------------------------------------------------------------

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.hasModelerChanged(changes)) {
      return;
    }

    this.attachToModeler();
  }

  ngOnDestroy(): void {
    this.clearActiveMarkers();
  }

  // ---------------------------------------------------------------------------
  // Simulation controls
  // ---------------------------------------------------------------------------

  start(): void {
    this.sim.start(this.definitionId);
    this.paintCurrentState();
  }

  step(): void {
    this.sim.step();
    this.paintCurrentState();
  }

  reset(): void {
    this.sim.reset();
    this.clearActiveMarkers();
  }

  // ---------------------------------------------------------------------------
  // Modeler integration
  // ---------------------------------------------------------------------------

  private attachToModeler(): void {
    const elementRegistry = this.modeler.get("elementRegistry");
    this.sim.attach(elementRegistry);
  }

  private paintCurrentState(): void {
    const activeElementIds = this.sim.state()?.activeElementIds ?? [];

    this.paintActiveElements(activeElementIds);
  }

  private paintActiveElements(ids: string[]): void {
    if (!this.modeler) {
      return;
    }

    const canvas = this.modeler.get("canvas");

    this.removePreviousMarkers(canvas);
    this.addActiveMarkers(canvas, ids);

    this.previousActive = [...ids];
  }

  private removePreviousMarkers(canvas: any): void {
    for (const id of this.previousActive) {
      canvas.removeMarker(id, "token-active");
    }
  }

  private addActiveMarkers(canvas: any, ids: string[]): void {
    for (const id of ids) {
      canvas.addMarker(id, "token-active");
    }
  }

  private clearActiveMarkers(): void {
    if (!this.modeler) {
      return;
    }

    const canvas = this.modeler.get("canvas");

    this.removePreviousMarkers(canvas);
    this.previousActive = [];
  }

  private hasModelerChanged(changes: SimpleChanges): boolean {
    return Boolean(changes["modeler"] && this.modeler);
  }
}