# paperclip-plugin-clickup

A [PaperclipAI](https://github.com/paperclipai/paperclip) plugin that imports and syncs tasks from [ClickUp](https://clickup.com) into Paperclip issues.

## Features

- **Automatic sync** — Pulls tasks from ClickUp every 30 minutes (configurable) and creates/updates Paperclip issues
- **Agent tools** — Exposes tools that Paperclip agents can use to interact with ClickUp:
  - `import-clickup-tasks` — Import tasks from a specific ClickUp list
  - `list-clickup-spaces` — List available spaces in your ClickUp workspace
  - `list-clickup-lists` — List available lists in a ClickUp space
- **Deduplication** — Tracks synced tasks to avoid duplicates and updates existing issues on re-sync
- **Metadata preservation** — Imports task description, status, priority, assignees, tags, and due dates

## Requirements

- PaperclipAI instance with plugin support enabled
- ClickUp API token ([generate one here](https://app.clickup.com/settings/apps))
- ClickUp Team (Workspace) ID

## Installation

```bash
# From local path
paperclipai plugin install /path/to/paperclip-plugin-clickup

# From npm (once published)
paperclipai plugin install paperclip-plugin-clickup
```

## Configuration

After installation, configure the plugin through the Paperclip dashboard or CLI. The following settings are required:

| Setting | Description | Required |
|---|---|---|
| `clickupApiKeyRef` | Secret reference for your ClickUp API token | Yes |
| `teamId` | Your ClickUp Team (Workspace) ID | Yes |
| `spaceIds` | Array of Space IDs to sync (empty = all spaces) | No |
| `syncIntervalMinutes` | Auto-sync interval in minutes (default: 30) | No |

### Finding your Team ID

1. Open ClickUp in your browser
2. Go to **Settings** > **Workspaces**
3. Your Team ID is in the URL: `https://app.clickup.com/<TEAM_ID>/settings/...`

### Setting up the API token

1. Generate a personal API token at https://app.clickup.com/settings/apps
2. Store it as a secret in your Paperclip instance
3. Reference the secret name in the `clickupApiKeyRef` config field

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Watch mode
npm run dev
```

### Project structure

```
paperclip-plugin-clickup/
├── src/
│   ├── manifest.ts      # Plugin manifest (capabilities, tools, jobs)
│   ├── worker.ts        # Plugin logic (sync, tools, data handlers)
│   └── clickup-api.ts   # ClickUp API v2 client
├── worker.js            # Entrypoint wrapper for the plugin host
├── manifest.js          # Manifest wrapper for the plugin host
├── package.json
└── tsconfig.json
```

## How it works

1. The plugin registers a scheduled job (`sync-tasks`) that runs on a cron schedule
2. On each run, it fetches tasks from the configured ClickUp spaces and lists
3. For each task, it either creates a new Paperclip issue or updates an existing one
4. Task metadata (status, priority, assignees, tags, due date, link) is preserved in the issue description
5. Plugin entities track the mapping between ClickUp task IDs and Paperclip issue IDs

## Capabilities

This plugin requests the following Paperclip capabilities:

| Capability | Purpose |
|---|---|
| `http.outbound` | Call the ClickUp API |
| `secrets.read-ref` | Resolve the API token secret |
| `issues.create` | Create Paperclip issues from ClickUp tasks |
| `issues.update` | Update existing synced issues |
| `issues.read` | Read issue data for sync comparison |
| `plugin.state.read/write` | Track sync state (last run, task count) |
| `events.subscribe` | Listen to Paperclip domain events |
| `jobs.schedule` | Run the periodic sync job |
| `agent.tools.register` | Expose tools to Paperclip agents |

## License

[MIT](LICENSE)
