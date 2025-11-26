# React Frontend - TypeScript File Upload (Ocean Professional)

A modern, lightweight React UI to upload .ts (TypeScript) files to a backend server, featuring drag-and-drop, file validation, progress reporting, and environment-aware API configuration.

## Features

- Drag-and-drop upload area
- .ts file validation (only accepts .ts)
- Multiple file selection
- Progress bar with cancel capability
- Environment-driven backend API base URL
- EnvInfo panel to quickly verify runtime configuration
- Ocean Professional theme (blue & amber accents), clean modern UI

## Environment Configuration

The app reads configuration from environment variables at build time (Create React App requires the `REACT_APP_` prefix).

Create a `.env` by copying `.env.example` and adjust as needed:

```
cp .env.example .env
```

Key variables:
- `REACT_APP_API_BASE`: Backend base URL for API calls (preferred)
- `REACT_APP_BACKEND_URL`: Fallback backend base URL if API_BASE not set
- `REACT_APP_FRONTEND_URL`: URL to display in EnvInfo (optional)
- `REACT_APP_WS_URL`: Displayed in EnvInfo (optional)
- `REACT_APP_NODE_ENV`: Displayed in EnvInfo
- Others in `.env.example` are for visibility in EnvInfo

The app posts files to `${REACT_APP_API_BASE || REACT_APP_BACKEND_URL || window.location.origin}/api/upload`.

## Development

Install dependencies and run:

```
npm install
npm start
```

Open http://localhost:3000.

## Build

```
npm run build
```

Outputs production build to `build/`.

## Testing

```
npm test
```

## Accessibility

- Upload area is keyboard focusable and operable
- Status messages use `role="status"` or `role="alert"` for screen readers
- Buttons have clear labels and are disabled appropriately during upload

## Code Overview

- `src/App.js`: Main app, UploadCard logic (drag-and-drop, file input, progress upload using XHR), EnvInfo panel, environment handling.
- `src/App.css`: Ocean Professional theme styles, layout, and component styles.

## Backend Contract

- Endpoint: `POST /api/upload`
- Payload: `multipart/form-data` with `files` fields (one per file)
- Response: Should return 2xx on success; errors are displayed in UI

If your backend uses a different route or field name, update `uploadFiles` in `src/App.js` accordingly.
