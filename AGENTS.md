# EthiopiaOne Frontend — AGENTS.md (pointer)

This is the **Angular 21** citizen portal UI (`E:\projects\malam-workflow-engine\ethiopiaone-serviceflow-ui`).

## CRITICAL: read the master session log
**IMMEDIATELY, at the start of every session, read the canonical session notes with the Read tool:**
- `E:\projects\AGENTS.md`

That master file contains ALL session history, architecture, API contracts, seed users/passwords, microservice URLs, open bugs, and design decisions across the three EthiopiaOne projects. Treat its contents as the source of truth. Edit it whenever session work changes; never maintain a divergent copy here.

## Project-specific commands (frontend)
- Dev server: `npm start` (ng serve, port 4200)
- Build: `npm run build` (production to `dist/`)
- Backend: `E:\projects\malam-workflow-engine\ethiopiaone-integration-service` (Spring Boot, port 8084; `.mvnw.cmd clean package -DskipTests` → `docker compose up -d --build eth1-integration-service`)
- Modeler: `E:\projects\malam-workflow-engine\ethiopiaone-workflow-modeler` (Angular 17, port 4300)