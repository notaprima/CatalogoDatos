<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->
- [x] Verify that the copilot-instructions.md file in the .github directory is created.

- [x] Clarify Project Requirements
	Project: Next.js web application for Data Warehouse catalog management with SQL Server backend

- [x] Scaffold the Project
	Created Next.js 14 project with TypeScript, Tailwind CSS, ESLint, and App Router

- [x] Customize the Project
	Implemented complete data catalog with search, filters, and CRUD for tables and columns

- [x] Install Required Extensions
	No additional extensions required

- [x] Compile the Project
	Project compiled successfully with npm run build

- [x] Create and Run Task
	Development server running at http://localhost:3000

- [x] Launch the Project
	Application launched and accessible in browser

- [x] Ensure Documentation is Complete
	README.md created with full project documentation

## Project Overview

This is a Data Catalog application for documenting SQL Server Data Warehouse tables and columns.

### Key Features
- Search with left-side filter panel (by schema and category)
- Table management with description and detailed explanation
- Column management with fields: description, processed, data origin, source table, source column
- SQL Server database connection for persistent storage
- Editable interface for maintaining the data catalog

### Configuration
Update `.env.local` with your SQL Server connection details before using the application.

### Running the Application
- Development: `npm run dev`
- Production: `npm run build && npm start`
- Initialize DB: POST request to `/api/init`
