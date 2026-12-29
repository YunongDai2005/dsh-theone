import { realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, posix, resolve, win32 } from 'node:path';
/** A reference is never a destination. Distinguish a positive destination in the user's own
 * words from a similarly named project or a folder the router only knows as a source. */
export function destinationProject(text, projects, pick, sources = []) {
    if (!projects.length)
        return;
    const normalize = (value) => value.normalize('NFKC').toLowerCase();
    const request = normalize(text);
    const token = (ch) => !!ch && /[a-z0-9_-]/i.test(ch);
    function named(value, path = false) {
        const name = normalize(value);
        const at = request.lastIndexOf(name);
        if (!name || at < 0)
            return false;
        const before = request.slice(0, at);
        const after = request.slice(at + name.length);
        // Never let 'site' match 'site-old', including in a path.
        if ((token(name[0]) && token(before.at(-1))) || (token(name.at(-1)) && token(after[0])))
            return false;
        if (!path && /[\\/]$/.test(before))
            return false;
        if (/(?:参考|借用|沿用|按照|照搬|不要|别动|不改|来自|取自|从|参照|借鉴|复用|from|based on|refer to|do not touch|copy|borrow|use)\s*["“「‘']?$/i.test(before))
            return false;
        if (/(?:拿|用|把|按|照)\s*["“「‘']?$/.test(before) && /(?:的|里的|中|上|用于|应用到|用到|放到|给|做个新)/.test(after))
            return false;
        return true;
    }
    const exact = projects.filter(item => named(item.path, true) && !sources.includes(item.path));
    if (exact.length > 0)
        return exact.length === 1 && (!pick || pick === exact[0].id) ? exact[0] : undefined;
    const names = projects.filter(item => !sources.includes(item.path) && named(item.name));
    const distinct = (project) => projects.filter(item => normalize(item.name) === normalize(project.name)).length === 1;
    if (names.length === 1 && distinct(names[0]) && (!pick || names[0].id === pick))
        return names[0];
    // No unambiguous name in this request. Do not trust a classifier's topical guess as a cwd.
    return undefined;
}
/** Identify structured file operands and recipients. A command is opaque and a change of
 * command requires a fresh decision. Native tool permissions are always enforced by DSH. */
export function operationTarget(tool, args, cwd) {
    const value = (args ?? {});
    const strings = (keys) => keys.flatMap(key => [value[key]].flat()
        .filter((item) => typeof item === 'string' && !!item.trim()));
    const [dir] = strings(['cwd']);
    const base = dir && (isAbsolute(dir) || cwd) ? resolve(cwd ?? dir, dir) : cwd;
    const paths = [...new Set(strings(['file_path', 'path', 'notebook_path', 'paths', 'filePath', 'directory', 'old_path', 'new_path', 'source_path', 'destination_path'])
            .map(raw => physicalPath(base ? resolve(base, raw) : raw)))];
    if (dir && base)
        paths.push(physicalPath(base));
    const destinations = strings(['recipient', 'recipients', 'to', 'cc', 'bcc', 'channel', 'target', 'destination', 'url']);
    const opaque = (!paths.length && !destinations.length) || typeof value.command === 'string';
    return { paths, destinations, identity: JSON.stringify([tool, cwd, paths, destinations, opaque ? args : undefined]) };
}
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
