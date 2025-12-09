# ACROSS AIRDECK

**Next-Generation Integrated Helicopter Operations Management System**

**ACROSS AIRDECK** is a high-fidelity, comprehensive platform designed to replace the legacy ATOMS system. It serves as the central operational hub for helicopter fleet management, flight scheduling, charter reservations, and resource allocation.

> **Key Goal**: Built with a focus on automation, real-time data visualization, and maintainability.

---

## 🛠 Tech Stack

The project utilizes a modern frontend architecture to ensure scalability and performance.

- **Core Framework**: Next.js (React)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **Data Fetching**:
  - **REST API**: For static master data (Users, Resources, Profiles).
  - **SSE (Server-Sent Events)**: For real-time updates (Flight status, Live schedule changes).
- **Icons & UI**: Lucide React / Headless UI

---

## 🎨 UI/UX Design System

### Design Philosophy

- **Professional & Data-Dense**: Prioritizes readability for high-volume operational data.
- **Clean & Intuitive**: Minimal cognitive load for operators.

### Theming

- **Default**: White Theme (Optimized for daylight operations).
- **Toggle**: Dark Theme support (Optimized for low-light/night operations).

### Responsiveness

- Fully responsive layout adapting to Desktop, Tablet, and Mobile viewports.

---

## 🚀 Key Features & Modules

### 1. Dashboard & Login

- **Secure Authentication**: Streamlined login process.
- **Operational Overview**: Real-time widgets displaying flight statuses (Scheduled, In-Flight, Completed), pending reservations, and quick actions.

### 2. Charter Reservation (CRUD)

- **Reservation Management**: Full lifecycle management of charter requests.
- **Advanced Filtering**: Filter by Consultation No, Company, Date Range, etc.
- **Detailed Forms**: Handling of flight nature (VIP/Medical/Cargo), permits, and file attachments.

### 3. Flight Schedule (Operations Hub)

- **Gantt Chart View**: Interactive timeline for fleet scheduling.
- **Data Grid View**: Traditional tabular view with sortable columns (ETD, ETA, ETE, Pax).
- **Real-Time Synchronization**: Updates via WebSocket/SSE.
- **Flight Logic**:
  - Input ATD/ATA.
  - Assign Crew (PIC/SIC).
  - Generate/Confirm Schedules.

### 4. Resource Management

Centralized management via tabs:

- **Passengers**: Database with privacy consent tracking.
- **Crew**: Pilot qualifications, flight hours, and contact info.
- **Fleet**: Aircraft details (AW139, H160, etc.) and status.
- **Heliports**: Origin/Destination management.
- **Clients**: Corporate client profiles.

### 5. Automation & Integrations

- **Auto-FPL**: Automatic generation of Operational Flight Plans.
- **Weight & Balance**: Automated calculation (Template support for AW139/H160).
- **Flight Briefing Packets**: Integration with external APIs:
  - **UBIKAIS**: ATC FPL and NOTAMs.
  - **Weather API**: Real-time aviation weather.
- **Reporting**: Auto-generation of Daily Ops Reports and Passenger Manifests (PDF/Email support).

---

## 📂 Project Structure

```bash
across-airdeck/
├── public/              # Static assets
├── src/
│   ├── app/             # Next.js App Router
│   │   ├── (auth)/      # Login routes
│   │   ├── dashboard/   # Main dashboard
│   │   ├── schedule/    # Flight Schedule
│   │   ├── reservation/ # Charter Reservations
│   │   └── resources/   # Resource Management
│   ├── components/      # UI components
│   ├── hooks/           # Custom hooks
│   ├── lib/             # Utilities
│   ├── stores/          # Zustand stores
│   ├── types/           # TypeScript types
│   └── styles/          # Tailwind setup
├── .env.local           # Env variables
└── tsconfig.json        # TS config
```

---

## 📋 Git Commit Convention

We follow the [Conventional Commits](https://www.conventionalcommits.org/) specification. Please ensure your commit messages follow this format:

`type: subject`

| Type         | Description                   | Example                                            |
| :----------- | :---------------------------- | :------------------------------------------------- |
| **feat**     | New feature                   | `feat: Add Gantt chart view to flight schedule`    |
| **fix**      | Bug fix                       | `fix: Resolve date picker issue on mobile`         |
| **chore**    | Maintainance (Build, Tools)   | `chore: Update tailwind dependencies`              |
| **docs**     | Documentation changes         | `docs: Update API documentation in README`         |
| **style**    | Code style (formatting, etc.) | `style: Apply prettier formatting`                 |
| **refactor** | Code refactoring              | `refactor: Optimize reservation calculation logic` |
| **test**     | Adding/Updating tests         | `test: Add unit tests for flight duration`         |
| **perf**     | Performance improvement       | `perf: Improve dashboard loading speed`            |

### 💡 Commit Message Rules

1. **Type** must be in lowercase.
2. **Subject** should be concise and descriptive.
3. Use the imperative mood in the subject line (e.g., "Add feature" instead of "Added feature").
