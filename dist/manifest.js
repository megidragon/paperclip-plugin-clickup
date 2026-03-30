const manifest = {
    id: "paperclip-plugin-clickup",
    apiVersion: 1,
    version: "0.1.0",
    displayName: "ClickUp Sync",
    description: "Import and sync tasks from ClickUp into Paperclip issues. Supports scheduled sync and manual import.",
    author: "Agustin <desarrollo2@busae.com>",
    categories: ["connector"],
    capabilities: [
        "http.outbound",
        "secrets.read-ref",
        "issues.create",
        "issues.update",
        "issues.read",
        "plugin.state.read",
        "plugin.state.write",
        "events.subscribe",
        "jobs.schedule",
        "agent.tools.register",
    ],
    entrypoints: {
        worker: "./worker.js",
    },
    instanceConfigSchema: {
        type: "object",
        properties: {
            clickupApiKeyRef: {
                type: "string",
                description: "Secret ref for the ClickUp API token",
            },
            teamId: {
                type: "string",
                description: "ClickUp Team (Workspace) ID",
            },
            spaceIds: {
                type: "array",
                items: { type: "string" },
                description: "ClickUp Space IDs to sync from (leave empty for all)",
            },
            syncIntervalMinutes: {
                type: "number",
                description: "Auto-sync interval in minutes (default: 30)",
                default: 30,
            },
        },
        required: ["clickupApiKeyRef", "teamId"],
    },
    jobs: [
        {
            jobKey: "sync-tasks",
            displayName: "Sync ClickUp Tasks",
            description: "Pull tasks from ClickUp and create/update Paperclip issues",
            schedule: "*/30 * * * *",
        },
    ],
    tools: [
        {
            name: "import-clickup-tasks",
            displayName: "Import ClickUp Tasks",
            description: "Import tasks from a specific ClickUp list into the current project",
            parametersSchema: {
                type: "object",
                properties: {
                    listId: {
                        type: "string",
                        description: "The ClickUp list ID to import tasks from",
                    },
                    statuses: {
                        type: "array",
                        items: { type: "string" },
                        description: "Filter by task statuses (e.g. ['open','in progress']). Empty means all.",
                    },
                    includeSubtasks: {
                        type: "boolean",
                        description: "Whether to include subtasks",
                        default: false,
                    },
                },
                required: ["listId"],
            },
        },
        {
            name: "list-clickup-spaces",
            displayName: "List ClickUp Spaces",
            description: "List available spaces in the configured ClickUp team",
            parametersSchema: {
                type: "object",
                properties: {},
            },
        },
        {
            name: "list-clickup-lists",
            displayName: "List ClickUp Lists",
            description: "List available lists in a ClickUp space",
            parametersSchema: {
                type: "object",
                properties: {
                    spaceId: {
                        type: "string",
                        description: "The ClickUp space ID",
                    },
                },
                required: ["spaceId"],
            },
        },
    ],
};
export default manifest;
