# Project
MsgMart is a Next.js marketplace/chat application for browsing products, chatting with sellers, cart, orders, notifications, rewards, and account settings.

# Stack
- Next.js 16.5, React 19.3, TypeScript
- Tailwind CSS 4, Base UI, Lucide React
- Local storage/session data; Next.js API route handlers

# Folders
- `src/app`: pages and API routes
- `src/components`: reusable UI and chat components
- `src/data`: static/catalog and domain data
- `src/hooks`: React hooks
- `src/lib`: local store, session, tracking, and utility helpers
- `src/server`: server-side validation, market, and AI logic

# Commands
- Run: `npm run dev`
- Build: `npm run build`
- Lint: `npm run lint`
- Start: `npm start`

# Rules
- Make small, focused changes; inspect only related files.
- Follow existing TypeScript, React, and component patterns.
- Reuse existing UI components from `src/components/ui`.
- Do not read or expose environment variables, secrets, logs, lock files, or build/generated folders.

# Scan Exclusions
- Never scan `node_modules`, `.next`, `dist`, `build`, coverage reports, caches, or lock/generated files.
- Never scan `.env`, `.env.*`, `*.log`, secret files, or dependency/build outputs.
- Before searching, limit scope to the relevant folder or file listed above.
