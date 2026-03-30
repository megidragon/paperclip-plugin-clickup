const BASE_URL = "https://api.clickup.com/api/v2";
export class ClickUpClient {
    http;
    apiToken;
    constructor(http, apiToken) {
        this.http = http;
        this.apiToken = apiToken;
    }
    async request(path, params) {
        const url = new URL(`${BASE_URL}${path}`);
        if (params) {
            for (const [k, v] of Object.entries(params)) {
                url.searchParams.set(k, v);
            }
        }
        const resp = await this.http.fetch(url.toString(), {
            method: "GET",
            headers: {
                Authorization: this.apiToken,
                "Content-Type": "application/json",
            },
        });
        if (!resp.ok) {
            const body = await resp.text();
            throw new Error(`ClickUp API error ${resp.status}: ${body}`);
        }
        return (await resp.json());
    }
    async getSpaces(teamId) {
        const data = await this.request(`/team/${teamId}/space`);
        return data.spaces;
    }
    async getFolders(spaceId) {
        const data = await this.request(`/space/${spaceId}/folder`);
        return data.folders;
    }
    async getFolderlessLists(spaceId) {
        const data = await this.request(`/space/${spaceId}/list`);
        return data.lists;
    }
    async getListsForSpace(spaceId) {
        const folders = await this.getFolders(spaceId);
        const folderLists = folders.flatMap((f) => f.lists);
        const folderlessLists = await this.getFolderlessLists(spaceId);
        return [...folderLists, ...folderlessLists];
    }
    async getTasks(listId, options) {
        const params = {
            page: String(options?.page ?? 0),
            include_closed: "true",
        };
        if (options?.statuses?.length) {
            for (const s of options.statuses) {
                params[`statuses[]`] = s;
            }
        }
        if (options?.includeSubtasks) {
            params["subtasks"] = "true";
        }
        const data = await this.request(`/list/${listId}/task`, params);
        return data.tasks;
    }
    async getAllTasks(listId, options) {
        const allTasks = [];
        let page = 0;
        let hasMore = true;
        while (hasMore) {
            const tasks = await this.getTasks(listId, { ...options, page });
            allTasks.push(...tasks);
            hasMore = tasks.length === 100;
            page++;
        }
        return allTasks;
    }
}
