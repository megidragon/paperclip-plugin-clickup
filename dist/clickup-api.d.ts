import type { PluginHttpClient } from "@paperclipai/plugin-sdk";
export interface ClickUpTask {
    id: string;
    name: string;
    description: string;
    status: {
        status: string;
        color: string;
    };
    priority: {
        id: string;
        priority: string;
    } | null;
    date_created: string;
    date_updated: string;
    due_date: string | null;
    assignees: Array<{
        id: number;
        username: string;
        email: string;
    }>;
    tags: Array<{
        name: string;
    }>;
    url: string;
    list: {
        id: string;
        name: string;
    };
    folder: {
        id: string;
        name: string;
    };
    space: {
        id: string;
    };
    parent: string | null;
}
export interface ClickUpSpace {
    id: string;
    name: string;
    statuses: Array<{
        status: string;
        color: string;
    }>;
}
export interface ClickUpList {
    id: string;
    name: string;
    folder: {
        id: string;
        name: string;
    };
    space: {
        id: string;
        name: string;
    };
    task_count: string;
}
export interface ClickUpFolder {
    id: string;
    name: string;
    lists: ClickUpList[];
}
export declare class ClickUpClient {
    private http;
    private apiToken;
    constructor(http: PluginHttpClient, apiToken: string);
    private request;
    getSpaces(teamId: string): Promise<ClickUpSpace[]>;
    getFolders(spaceId: string): Promise<ClickUpFolder[]>;
    getFolderlessLists(spaceId: string): Promise<ClickUpList[]>;
    getListsForSpace(spaceId: string): Promise<ClickUpList[]>;
    getTasks(listId: string, options?: {
        statuses?: string[];
        includeSubtasks?: boolean;
        page?: number;
    }): Promise<ClickUpTask[]>;
    getAllTasks(listId: string, options?: {
        statuses?: string[];
        includeSubtasks?: boolean;
    }): Promise<ClickUpTask[]>;
}
