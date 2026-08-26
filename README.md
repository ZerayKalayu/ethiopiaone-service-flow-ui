# EthiopiaOne Service Flow UI

Angular 21 frontend for the EthiopiaOne Government Digital Services platform. Provides a citizen-facing application portal and an internal workflow panel where government staff review, process, and approve citizen service requests.

## Features

- **Citizen Portal** — Submit passport applications, upload required documents, track application status
- **Workflow Panel** — 4-step review chain (Receptionist → Reviewer → Payment Officer → Supervisor) with task claiming and completion
- **Document Viewer** — In-app PDF and image preview with MinIO-backed storage
- **JWT Authentication** — Login, role-based access control, password management
- **Responsive Material Design** — Angular Material components with a clean, government-grade UI

## Tech Stack

- **Angular 21** — Standalone components, signals, functional interceptors
- **Angular Material 3** — Dialogs, tables, stepper, form fields
- **RxJS** — Reactive data flow with `HttpClient`
- **TypeScript 5.8** — Strict mode

## Quick Start

### Prerequisites

- Node.js 20+
- Backend running at `http://localhost:8084` (see [ethiopiaone-integration-service](https://github.com/ZerayKalayu/ethiopiaone-integration-service))

### Development

```bash
npm install
ng serve
```

Open [http://localhost:4200](http://localhost:4200).

### Default Credentials

| Username | Password | Roles |
|----------|----------|-------|
| `admin` | `Passw0rd!` | All roles |
| `receptionist` | `Passw0rd!` | RECEPTIONIST |
| `reviewer` | `Passw0rd!` | REVIEWER |
| `payment` | `Passw0rd!` | PAYMENT_OFFICER |
| `supervisor` | `Passw0rd!` | SUPERVISOR |

### Build

```bash
ng build --configuration=production
```

Output is written to `dist/ethiopiaone-serviceflow-ui/`.

## Architecture

```
┌──────────────────────────────────────────────────────┐
│               Angular Frontend (this repo)            │
│                                                      │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────┐  │
│  │ Auth Module │  │ Citizen App  │  │ Workflow   │  │
│  │ Login, JWT  │  │ Portal       │  │ Panel      │  │
│  └──────┬──────┘  └──────┬───────┘  └─────┬──────┘  │
│         │                │                │          │
│  ┌──────▼────────────────▼────────────────▼──────┐   │
│  │          HttpClient + authInterceptor         │   │
│  │        (adds JWT Bearer to all requests)      │   │
│  └──────────────────────┬───────────────────────┘   │
└─────────────────────────┼────────────────────────────┘
                          │ HTTP / REST
┌─────────────────────────▼────────────────────────────┐
│        Integration Service (backend)                  │
│        http://localhost:8084                           │
└──────────────────────────────────────────────────────┘
```

## Project Structure

```
src/app/
├── core/
│   ├── guards/              # Route guards (auth, role)
│   ├── interceptors/        # HTTP auth interceptor
│   ├── models/              # TypeScript interfaces
│   └── services/            # AuthService, DocumentService, WorkflowService
├── features/
│   ├── applications/        # Citizen application list + workflow panel
│   │   ├── application-list/
│   │   └── workflow-panel/  # Task review, document viewer dialog
│   ├── auth/                # Login, change password
│   ├── dashboard/           # Role-based landing page
│   └── services/            # Service catalog, public service list
├── shared/                  # Layout shell, shared components
└── environments/            # environment.ts / environment.prod.ts
```

## Key Pages

| Route | Description |
|-------|-------------|
| `/login` | JWT login form |
| `/dashboard` | Role-based home (citizen vs. government staff) |
| `/services` | Browse available government services |
| `/applications` | List applications for the logged-in user |
| `/applications/:ref/workflow` | Workflow panel — review, claim, complete tasks |
| `/change-password` | Change own password |

## License

EthiopiaOne Government Digital Services
