import { realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, posix, resolve, win32 } from 'node:path';
/** Compare already resolved paths without hitting the filesystem for each pair. */
export function withinFolder(cwd, folder) {
    const windows = /^[a-z]:[\\/]|^\\\\/i.test(folder) || /^[a-z]:[\\/]|^\\\\/i.test(cwd);
    const normalize = (value) => (windows ? win32.normalize(value).replace(/\\/g, '/').toLowerCase() : posix.normalize(value)).replace(/\/+$/, '');
    const root = normalize(folder), path = normalize(cwd);
    return path === root || path.startsWith(root + '/');
}
/** DSH records physical roots. Resolve aliases even when an edit is creating a new file. */
export function physicalPath(path) {
    if (!isAbsolute(path))
        return path;
    let current = resolve(path);
    const suffix = [];
    for (;;) {
        try {
            return join(realpathSync.native(current), ...suffix);
        }
        catch {
            const parent = dirname(current);
            if (parent === current)
                return resolve(path);
            suffix.unshift(basename(current));
            current = parent;
        }
    }
}
/** A workspace may own several directory resources. A directory shared between
 * environments is one routing target. TheOne never edits workspace membership. */
export function workspaceFolders(ctx) {
    const registry = ctx.get('workspaceRegistry');
    if (!registry || typeof registry.list !== 'function')
        return { folders: [] };
    const folders = new Set();
    let fallback;
    let workspaces;
    try {
        workspaces = registry.list();
    }
    catch {
        return { folders: [] };
    }
    for (const workspace of workspaces) {
        try {
            // Pre-environment DSH put the directory on the workspace itself.
            const legacy = 'path' in workspace && typeof workspace.path === 'string' ? workspace.path : undefined;
            const id = workspace.defaultEnvironmentId;
            const main = legacy ?? registry.environments.mainDirectory(id);
            const paths = legacy ? [legacy] : registry.environments.require(id).resources
                .filter(resource => resource.kind === 'dir').map(resource => resource.path);
            for (const path of paths) {
                try {
                    if (!statSync(path, { throwIfNoEntry: false })?.isDirectory())
                        continue;
                }
                catch {
                    continue;
                }
                const root = physicalPath(path);
                if (basename(root) === 'default-workspace' && basename(dirname(root)) === 'deepseek-harness') {
                    if (path === main)
                        fallback ??= root;
                }
                else
                    folders.add(root);
            }
        }
        catch { /* One offline or deleted environment must not hide the other projects. */ }
    }
    return { folders: [...folders], fallback };
}
