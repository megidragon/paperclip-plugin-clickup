import type { PluginHttpClient } from "@paperclipai/plugin-sdk";

const BASE_URL = "https://api.clickup.com/api/v2";

export interface ClickUpTask {
  id: string;
  name: string;
  description: string;
  status: { status: string; color: string };
  priority: { id: string; priority: string } | null;
  date_created: string;
  date_updated: string;
  due_date: string | null;
  assignees: Array<{ id: number; username: string; email: string }>;
  tags: Array<{ name: string }>;
  url: string;
  list: { id: string; name: string };
  folder: { id: string; name: string };
  space: { id: string };
  parent: string | null;
}

export interface ClickUpSpace {
  id: string;
  name: string;
  statuses: Array<{ status: string; color: string }>;
}

export interface ClickUpList {
  id: string;
  name: string;
  folder: { id: string; name: string };
  space: { id: string; name: string };
  task_count: string;
}

export interface ClickUpFolder {
  id: string;
  name: string;
  lists: ClickUpList[];
}

export class ClickUpClient {
  constructor(
    private http: PluginHttpClient,
    private apiToken: string,
  ) {}

  private async request<T>(path: string, params?: Record<string, string>): Promise<T> {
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

    return (await resp.json()) as T;
  }

  async getSpaces(teamId: string): Promise<ClickUpSpace[]> {
    const data = await this.request<{ spaces: ClickUpSpace[] }>(
      `/team/${teamId}/space`,
    );
    return data.spaces;
  }

  async getFolders(spaceId: string): Promise<ClickUpFolder[]> {
    const data = await this.request<{ folders: ClickUpFolder[] }>(
      `/space/${spaceId}/folder`,
    );
    return data.folders;
  }

  async getFolderlessLists(spaceId: string): Promise<ClickUpList[]> {
    const data = await this.request<{ lists: ClickUpList[] }>(
      `/space/${spaceId}/list`,
    );
    return data.lists;
  }

  async getListsForSpace(spaceId: string): Promise<ClickUpList[]> {
    const folders = await this.getFolders(spaceId);
    const folderLists = folders.flatMap((f) => f.lists);
    const folderlessLists = await this.getFolderlessLists(spaceId);
    return [...folderLists, ...folderlessLists];
  }

  async getTasks(
    listId: string,
    options?: {
      statuses?: string[];
      includeSubtasks?: boolean;
      page?: number;
    },
  ): Promise<ClickUpTask[]> {
    const params: Record<string, string> = {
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

    const data = await this.request<{ tasks: ClickUpTask[] }>(
      `/list/${listId}/task`,
      params,
    );
    return data.tasks;
  }

  async getAllTasks(
    listId: string,
    options?: { statuses?: string[]; includeSubtasks?: boolean },
  ): Promise<ClickUpTask[]> {
    const allTasks: ClickUpTask[] = [];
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
