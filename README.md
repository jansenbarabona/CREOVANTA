# CREOVANTA CREATOR OS

A self-hostable Node.js creator command center for tasks, calendar planning, faceless content workflows, affiliate link tracking, AI assistance, GitHub discovery, automation planning and email reminders.

## Requirements
- Node.js 20+
- npm
- Optional: AI API key, SMTP account, GitHub token

## Run locally (Windows 11)
1. Extract the ZIP.
2. Open the extracted `CREOVANTA-creator-os` folder in VS Code.
3. Copy `.env.example` to `.env`.
4. Open Terminal in that folder and run:

   ```bash
   npm install
   npm start
   ```

5. Open `http://localhost:3000`.

For development with automatic server restart: `npm run dev`.

## Configure AI
Set these environment variables in `.env` locally or your hosting provider:
- `AI_BASE_URL` (default OpenAI-compatible `/v1` endpoint)
- `AI_API_KEY`
- `AI_MODEL`

For an OpenAI-compatible local endpoint, use its reachable base URL. A cloud host cannot reach `localhost` on your own PC; local Ollama/LM Studio works when this app runs on the same machine, or expose a secured remote endpoint.

## Configure email
Set:
- `SMTP_HOST`
- `SMTP_PORT` (commonly 587)
- `SMTP_SECURE` (`false` for STARTTLS on 587; `true` for implicit TLS on 465)
- `SMTP_USER`
- `SMTP_PASS`
- `EMAIL_FROM`
- `NOTIFICATION_EMAIL`

Then open Settings & Integrations and click **Send test email**. Daily task digest runs at 8:00 AM using `APP_TIMEZONE` (default Asia/Manila). Some hosts sleep or restart free services; scheduled jobs may not run reliably on sleeping instances. Use a persistent host or an external scheduler for dependable reminders.

## Deploy to Render
1. Create a GitHub repository and upload the extracted project files (upload the files inside the project folder, not the ZIP itself).
2. In Render, choose **New → Web Service**, connect the repository.
3. Render detects `render.yaml`, or enter:
   - Build command: `npm install`
   - Start command: `npm start`
4. Add environment variables from `.env.example` in Render's Environment settings.
5. Deploy and open the generated URL.

Alternative: deploy with Docker using the included Dockerfile.

## Important deployment notes
- This starter stores data in `data/db.json`. The filesystem on many cloud hosts is ephemeral; data can be lost on redeploy/restart. For production, migrate to PostgreSQL/Supabase or attach a persistent disk before relying on it.
- Set a strong `DASHBOARD_PASSWORD` on any public deployment. The simple password header guard is a starter protection, not a complete multi-user authentication system. Do not expose sensitive personal or financial data until proper authentication and database access controls are added.
- Never commit `.env`, API keys, SMTP passwords or social platform secrets to GitHub.
- Back up your data.

## Social media publishing
The Social Media Hub currently supports planning and workflow tracking. It does not auto-publish. Facebook/Instagram, TikTok, YouTube, X and LinkedIn each have their own official APIs, app registration, permission scopes, review requirements, rate limits and content policies. Add a provider integration only after obtaining approved API access. Never store account passwords or bypass platform restrictions.

## AI agents and skills
The included agent roles are safe prompt playbooks. They do not have independent unrestricted computer access. To make agents perform actions, connect narrowly scoped tools, implement server-side authorization, log actions and require approval for publishing, spending, sending messages or modifying external accounts.

## Automation
- Built-in: daily due/overdue task email digest at 8:00 AM when SMTP is configured and the host is running.
- Other automation records are planning entries and manual triggers only. Connect real action handlers before treating them as live automations.
- Use an always-on hosting service or external scheduler for dependable scheduled execution.

## Current feature status
| Feature | Status |
|---|---|
| Dashboard, tasks, calendar, content planner | Working |
| Affiliate link organizer | Working |
| AI assistant | Works after API configuration |
| GitHub repository search | Working (public API) |
| Email test and daily digest | Works after SMTP configuration |
| Social account connection / auto-publishing | Requires official API integration |
| Multi-agent autonomous execution | Agent playbooks included; execution integrations not yet connected |
| Persistent production database | Upgrade required |

This is a deployable foundation, not a claim that third-party accounts are already authorized or connected.
