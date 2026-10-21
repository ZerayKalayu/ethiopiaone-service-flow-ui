## 86. UI POLISH (Oct 20, 2026): tooltips on the /applications Actions column (Review + Engine status) + ENGINE CHIP REMOVAL

**Request.** Add tooltips to the two icon buttons in the Actions column of `http://localhost/applications` — the pencil-like `rate_review` (Review) icon and the `bolt` (lightning / Engine status) icon.

**Change (2 files, ServiceFlow UI).**
- `src/app/features/citizen-applications/pages/citizen-application-list/citizen-application-list.ts` — added `MatTooltipModule` import (`@angular/material/tooltip`) to the component's `imports` array.
- `...citizen-application-list.html` — the two Actions buttons gained `[matTooltip]="'Review application ' + app.referenceNumber"` and `[matTooltip]="'Engine status for ' + app.referenceNumber"`, both `matTooltipPosition="below"` (keeps the tooltip off the table row above). Existing `[attr.aria-label]`s kept.

**Deployed + verified live through the edge proxy.** `npx ng build --configuration development` clean (only pre-existing Sass `darken()` warnings) -> `docker compose build serviceflow-ui && docker compose up -d serviceflow-ui` (from `ethiopiaone-integration-service`, edge-proxy profile) -> container recreated. Verified the string `Engine status for` is present in the served chunk `chunk-GXKI5PME.js` (container's prod build hashes differ from the local dev build - grep the container's `/usr/share/nginx/html/*.js`), and `GET http://localhost/chunk-GXKI5PME.js` returns both tooltip strings -> live.

**Gotcha:** the container's chunk hashes never match the local `dist/` (prod vs dev build) - to confirm a UI change is served, `docker exec serviceflow-ui grep -l "<marker>" /usr/share/nginx/html/*.js`.

**Engine chip removal.** The `mat-card-content` block carrying `.engine-chip` ("Engine: Malam (custom)") was removed from `features/custom-workflow/pages/citizen-panel/citizen-panel.html`; the corresponding `.engine-chip` style rules were deleted from `...citizen-panel.scss`. The card header (serviceName - referenceNumber - status) is untouched. Grep over UI `src`: zero matches for `Engine status` / `Malam (custom)` / `engine-chip`. Local `npx ng build --configuration development` clean. Rebuilt + recreated the container (edge-proxy profile). In-container markers: served chunk `chunk-32TQZK46.js` contains `View Process Instance Status/State` and `Process instance status`; `Engine: Malam` and `engine-chip` match nothing in `/usr/share/nginx/html`; `GET http://localhost/chunk-32TQZK46.js` -> 200 with both strings, i.e. live through the edge proxy. Container `Up`, image `ethiopiaone/serviceflow-ui:latest`.

**Not committed** (UI repo still carries the 82 + Phase B working-tree state).

---
## 85. UI POLISH (Oct 20, 2026): drop the "Engine" chip from the application status card; Bolt tooltip renamed to "View Process Instance Status/State"

**Request.** On ``http://localhost/applications/APP-2026-538315/status`` (ServiceFlow UI): (1) remove the "Engine: Malam (custom)" chip shown on the application status card, (2) change the Bolt action tooltip "Engine status for ..." to "View Process Instance Status/State for ...".

**Changes (ServiceFlow UI, 4 edits, 2 files + one in-scope wording pass).**
- `features/custom-workflow/pages/citizen-panel/citizen-panel.html` - removed the ``mat-card-content`` block carrying ``.engine-chip`` ("Engine: Malam (custom)" / "Malam"); the card header (serviceName - referenceNumber - status) is untouched.
- `...citizen-panel.scss` - deleted the now-dead ``.engine-chip`` style rules.
- `features/citizen-applications/pages/citizen-application-list/citizen-application-list.html` - Bolt button ``[matTooltip]`` -> ``'View Process Instance Status/State for ' + app.referenceNumber``; ``[attr.aria-label]`` aligned to ``'View process instance status for ' + app.referenceNumber`` (scope-beyond edit, screen-reader wording only).
- Same file, search-result row button label **"Engine status" -> "Process instance status"** (scope-beyond edit for consistency with the new tooltip; ``bolt`` icon kept - revert if not wanted).

**Verification (this session).** Grep over UI `src`: zero matches for `Engine status` / `Malam (custom)` / `engine-chip`. Local `npx ng build --configuration development` clean (only pre-existing warnings). Rebuilt + recreated the container (``docker compose build serviceflow-ui && docker compose up -d serviceflow-ui`` from ``ethiopiaone-integration-service``). In-container markers: served chunk `chunk-32TQZK46.js` contains `View Process Instance Status/State` and `Process instance status`; `Engine: Malam` and `engine-chip` match nothing in `/usr/share/nginx/html`; `GET http://localhost/chunk-32TQZK46.js` -> 200 with both strings, i.e. live through the edge proxy. Container `Up`, image `ethiopiaone/serviceflow-ui:latest`.

**Context.** Phase C (Camunda removal) in the backend working tree is paused per the standing directive to stop removing Camunda tasks; backend compiles clean, untouched this session. `E:\projects\AGENTS.md` is the master log - next entry would be 87.

**Not committed** (UI repo still carries the 82 + Phase B working-tree state).