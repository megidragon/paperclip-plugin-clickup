import { definePlugin } from "@paperclipai/plugin-sdk";
import { ClickUpClient } from "./clickup-api.js";
async function getClient(ctx) {
    const config = (await ctx.config.get());
    const apiToken = await ctx.secrets.resolve(config.clickupApiKeyRef);
    return { client: new ClickUpClient(ctx.http, apiToken), config };
}
function mapPriority(priority) {
    if (!priority)
        return "none";
    const map = {
        "1": "urgent",
        "2": "high",
        "3": "normal",
        "4": "low",
    };
    return map[priority.id] ?? "none";
}
function buildIssueDescription(task) {
    const parts = [];
    if (task.description) {
        parts.push(task.description);
    }
    parts.push("");
    parts.push("---");
    parts.push(`**ClickUp Link:** ${task.url}`);
    parts.push(`**ClickUp ID:** ${task.id}`);
    parts.push(`**Status:** ${task.status.status}`);
    parts.push(`**Priority:** ${mapPriority(task.priority)}`);
    if (task.assignees.length > 0) {
        parts.push(`**Assignees:** ${task.assignees.map((a) => a.username).join(", ")}`);
    }
    if (task.tags.length > 0) {
        parts.push(`**Tags:** ${task.tags.map((t) => t.name).join(", ")}`);
    }
    if (task.due_date) {
        parts.push(`**Due Date:** ${new Date(Number(task.due_date)).toISOString()}`);
    }
    return parts.join("\n");
}
async function syncTaskToIssue(ctx, task, companyId) {
    const existingEntities = await ctx.entities.list({
        entityType: "clickup-task",
        externalId: task.id,
    });
    const description = buildIssueDescription(task);
    if (existingEntities.length > 0) {
        const entity = existingEntities[0];
        const paperclipIssueId = entity.data.paperclipIssueId;
        if (paperclipIssueId) {
            await ctx.issues.update(paperclipIssueId, { title: `[ClickUp] ${task.name}`, description }, companyId);
        }
        await ctx.entities.upsert({
            entityType: "clickup-task",
            scopeKind: "company",
            scopeId: companyId,
            externalId: task.id,
            title: task.name,
            status: task.status.status,
            data: {
                ...task,
                paperclipIssueId,
                lastSyncedAt: new Date().toISOString(),
            },
        });
    }
    else {
        const issue = await ctx.issues.create({
            companyId,
            title: `[ClickUp] ${task.name}`,
            description,
        });
        await ctx.entities.upsert({
            entityType: "clickup-task",
            scopeKind: "company",
            scopeId: companyId,
            externalId: task.id,
            title: task.name,
            status: task.status.status,
            data: {
                ...task,
                paperclipIssueId: issue.id,
                lastSyncedAt: new Date().toISOString(),
            },
        });
    }
}
const plugin = definePlugin({
    async setup(ctx) {
        ctx.logger.info("ClickUp plugin starting up");
        // -- Scheduled sync job --
        ctx.jobs.register("sync-tasks", async (job) => {
            ctx.logger.info("Starting ClickUp sync job", { runId: job.runId });
            const { client, config } = await getClient(ctx);
            const spaces = config.spaceIds?.length
                ? config.spaceIds
                : (await client.getSpaces(config.teamId)).map((s) => s.id);
            let totalSynced = 0;
            for (const spaceId of spaces) {
                const lists = await client.getListsForSpace(spaceId);
                for (const list of lists) {
                    const tasks = await client.getAllTasks(list.id);
                    for (const task of tasks) {
                        await syncTaskToIssue(ctx, task, config.teamId);
                        totalSynced++;
                    }
                }
            }
            await ctx.state.set({ scopeKind: "instance", stateKey: "last-sync" }, {
                completedAt: new Date().toISOString(),
                tasksSynced: totalSynced,
                trigger: job.trigger,
            });
            ctx.logger.info("ClickUp sync completed", { totalSynced });
        });
        // -- Agent tool: import tasks from a specific list --
        ctx.tools.register("import-clickup-tasks", {
            displayName: "Import ClickUp Tasks",
            description: "Import tasks from a ClickUp list into this project",
            parametersSchema: {
                type: "object",
                properties: {
                    listId: { type: "string" },
                    statuses: { type: "array", items: { type: "string" } },
                    includeSubtasks: { type: "boolean" },
                },
                required: ["listId"],
            },
        }, async (params, runCtx) => {
            const { listId, statuses, includeSubtasks } = params;
            const { client } = await getClient(ctx);
            const tasks = await client.getAllTasks(listId, {
                statuses,
                includeSubtasks,
            });
            for (const task of tasks) {
                await syncTaskToIssue(ctx, task, runCtx.companyId);
            }
            return {
                content: `Imported ${tasks.length} tasks from ClickUp list ${listId}`,
                data: { count: tasks.length, listId },
            };
        });
        // -- Agent tool: list spaces --
        ctx.tools.register("list-clickup-spaces", {
            displayName: "List ClickUp Spaces",
            description: "List available spaces in the configured ClickUp team",
            parametersSchema: { type: "object", properties: {} },
        }, async () => {
            const { client, config } = await getClient(ctx);
            const spaces = await client.getSpaces(config.teamId);
            const summary = spaces
                .map((s) => `- ${s.name} (ID: ${s.id})`)
                .join("\n");
            return {
                content: `Found ${spaces.length} spaces:\n${summary}`,
                data: { spaces },
            };
        });
        // -- Agent tool: list lists in a space --
        ctx.tools.register("list-clickup-lists", {
            displayName: "List ClickUp Lists",
            description: "List available lists in a ClickUp space",
            parametersSchema: {
                type: "object",
                properties: { spaceId: { type: "string" } },
                required: ["spaceId"],
            },
        }, async (params) => {
            const { spaceId } = params;
            const { client } = await getClient(ctx);
            const lists = await client.getListsForSpace(spaceId);
            const summary = lists
                .map((l) => `- ${l.name} (ID: ${l.id}, Folder: ${l.folder.name}, Tasks: ${l.task_count})`)
                .join("\n");
            return {
                content: `Found ${lists.length} lists in space ${spaceId}:\n${summary}`,
                data: { lists },
            };
        });
        // -- Data handler for UI sync status --
        ctx.data.register("sync-status", async () => {
            const lastSync = await ctx.state.get({
                scopeKind: "instance",
                stateKey: "last-sync",
            });
            const entities = await ctx.entities.list({
                entityType: "clickup-task",
                limit: 1,
            });
            return {
                lastSync,
                totalTrackedTasks: entities.length,
            };
        });
        // -- Action handler for manual sync trigger --
        ctx.actions.register("trigger-sync", async () => {
            ctx.logger.info("Manual sync triggered from UI");
            return { triggered: true };
        });
    },
    async onHealth() {
        return { status: "ok" };
    },
    async onValidateConfig(config) {
        const errors = [];
        if (!config.clickupApiKeyRef) {
            errors.push("ClickUp API key secret reference is required");
        }
        if (!config.teamId) {
            errors.push("ClickUp Team ID is required");
        }
        return {
            ok: errors.length === 0,
            errors: errors.length > 0 ? errors : undefined,
        };
    },
});
export default plugin;
