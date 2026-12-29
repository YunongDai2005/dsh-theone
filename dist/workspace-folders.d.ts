import type { Context } from '@deepseek-ai/cordis';
/** Compare already resolved paths without hitting the filesystem for each pair. */
export declare function withinFolder(cwd: string, folder: string): boolean;
/** DSH records physical roots. Resolve aliases even when an edit is creating a new file. */
export declare function physicalPath(path: string): string;
/** A workspace may own several directory resources. A directory shared between
 * environments is one routing target. TheOne never edits workspace membership. */
export declare function workspaceFolders(ctx: Context): {
    folders: string[];
    fallback?: string;
};
