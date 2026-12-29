import type { Context } from '@deepseek-ai/cordis';
export interface ProjectFolder {
    id: string;
    name: string;
    path: string;
}
/** A reference is never a destination. Distinguish a positive destination in the user's own
 * words from a similarly named project or a folder the router only knows as a source. */
export declare function destinationProject(text: string, projects: ProjectFolder[], pick?: string, sources?: readonly string[]): ProjectFolder | undefined;
/** Identify structured file operands and recipients. A command is opaque and a change of
 * command requires a fresh decision. Native tool permissions are always enforced by DSH. */
export declare function operationTarget(tool: string, args: unknown, cwd?: string): {
    paths: string[];
    destinations: string[];
    identity: string;
};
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
