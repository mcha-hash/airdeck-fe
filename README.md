🚁 ACROSS AIRDECK
Next-Generation Integrated Helicopter Operations Management System

ACROSS AIRDECK is a high-fidelity, comprehensive platform designed to replace the legacy ATOMS system. It serves as the central operational hub for helicopter fleet management, flight scheduling, charter reservations, and resource allocation.

Built with a focus on automation, real-time data visualization, and maintainability, AIRDECK empowers flight operators with a modern, data-dense, and intuitive interface.

🛠 Tech Stack
The project utilizes a modern frontend architecture to ensure scalability and performance.

Core Framework: Next.js (React)

Language: TypeScript

Styling: Tailwind CSS

State Management: Zustand

Data Fetching:

REST API: For static master data (Users, Resources, Profiles).

Server-Sent Events (SSE): For real-time updates (Flight status, Live schedule changes).

Icons & UI: Lucide React / Headless UI

🎨 UI/UX Design System
Design Philosophy: Professional, Clean, Data-Dense. Prioritizes readability for high-volume operational data.

Theming:

Default: White Theme (Optimized for daylight operations).

Toggle: Dark Theme (Optimized for low-light/night operations).

Responsiveness: Fully responsive layout adapting to Desktop, Tablet, and Mobile viewports.

🚀 Key Features & Modules

1. Dashboard & Login
   Secure Authentication: Streamlined login process.

Operational Overview: Real-time widgets displaying flight statuses (Scheduled, In-Flight, Completed), pending reservations, and quick actions.

2. Charter Reservation (CRUD)
   Reservation Management: Full lifecycle management of charter requests.

Advanced Filtering: Filter by Consultation No, Company, Date Range, etc.

Detailed Forms: Handling of flight nature (VIP/Medical/Cargo), permits, and file attachments.

3. Flight Schedule (Operations Hub)
   Gantt Chart View: Interactive timeline for fleet scheduling.

Data Grid View: Traditional tabular view with sortable columns (ETD, ETA, ETE, Pax).

Real-Time Synchronization: Updates via WebSocket/SSE for collaborative planning.

Flight Logic:

Manage ATD/ATA.

Assign Crew (PIC/SIC).

Generate/Confirm Schedules.

4. Resource Management
   Centralized management tabs for:

Passengers: Database with privacy consent tracking.

Crew: Pilot qualifications, flight hours, and contact info.

Fleet: Aircraft details (AW139, H160, etc.) and status.

Heliports: Origin/Destination management.

Clients: Corporate client profiles.

5. Automation & Integrations
   Auto-FPL: Automatic generation of Operational Flight Plans.

Weight & Balance: Automated calculation with templates specific to aircraft type (e.g., AW139 vs. H160).

Flight Briefing Packets: Integration with external APIs:

UBIKAIS: For ATC FPL and NOTAMs.

Weather API (global.amo.go.kr): For real-time aviation weather.

Reporting: Auto-generation of Daily Ops Reports and Passenger Manifests (PDF/Email support).

📂 Project Structure
Bash

across-airdeck/
├── public/ # Static assets (images, icons)
├── src/
│ ├── app/ # Next.js App Router (Pages & Layouts)
│ │ ├── (auth)/ # Login related routes
│ │ ├── dashboard/ # Main dashboard
│ │ ├── schedule/ # Flight Schedule (Gantt/Grid)
│ │ ├── reservation/ # Charter Reservations
│ │ └── resources/ # Resource Management Tabs
│ ├── components/ # Reusable UI components
│ │ ├── common/ # Buttons, Inputs, Modals
│ │ ├── layout/ # Sidebar, Header, ThemeToggle
│ │ └── widgets/ # Dashboard specific widgets
│ ├── hooks/ # Custom React hooks (useSSE, etc.)
│ ├── lib/ # Utility functions (Date formatting, API wrappers)
│ ├── stores/ # Zustand state stores (useFlightStore, useThemeStore)
│ ├── types/ # TypeScript interfaces & types
│ └── styles/ # Global styles & Tailwind directives
├── .env.local # Environment variables
├── tailwind.config.ts # Tailwind configuration
└── tsconfig.json # TypeScript configuration
⚙️ Getting Started
Prerequisites
Node.js (v18 or higher)

npm or yarn

Installation
Clone the repository:

Bash

git clone https://github.com/organization/across-airdeck.git
cd across-airdeck
Install dependencies:

Bash

npm install

# or

yarn install
Environment Setup: Create a .env.local file in the root directory and configure the following:

코드 스니펫

NEXT_PUBLIC_API_URL=http://api.across-platform.com/v1
NEXT_PUBLIC_SSE_URL=http://api.across-platform.com/events
NEXT_PUBLIC_UBIKAIS_API_KEY=your_key_here
NEXT_PUBLIC_WEATHER_API_KEY=your_key_here
Run the development server:

Bash

npm run dev
Open http://localhost:3000 with your browser to see the result.

🤝 Contribution Guidelines
Branching Strategy: Use feature/feature-name or fix/bug-name.

Commit Messages: Follow Conventional Commits (e.g., feat: add gantt chart view, fix: reservation date picker bug).

Linting: Ensure npm run lint passes before pushing.

Code Style: Strict adherence to TypeScript strict mode and Tailwind class ordering (via Prettier plugin).

📝 License
This project is proprietary software of ACROSS Platform. Unauthorized copying or distribution is strictly prohibited.
