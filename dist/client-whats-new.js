import { TOUR_EDITION } from "./whats-new.js";
const path = '/api/theone/whats-new';
/** A visible window can still be behind another app, a modal or a draft. */
function ready() {
    if (document.hidden || !document.hasFocus())
        return false;
    const editor = document.activeElement?.closest('input,textarea,[contenteditable]:not([contenteditable="false"])');
    if (editor && ('value' in editor ? String(editor.value) : editor.textContent)?.trim())
        return false;
    return ![...document.querySelectorAll('dialog[open], [aria-modal="true"], [role="dialog"], .theone-context-menu')]
        .some(element => element.getClientRects().length);
}
/** A background client cannot spend the host's one-time claim. Check again
 * after both network round trips: the person might already be doing something. */
export function whatsNew(signal, show) {
    let active = false, busy = false, retired = false, won = false;
    let observer;
    const claim = async () => {
        const response = await fetch(path, { method: 'POST', signal, cache: 'no-store',
            headers: { 'content-type': 'application/json' }, body: JSON.stringify({ edition: TOUR_EDITION }) });
        return response.ok && (await response.json()).show === true;
    };
    const stop = () => {
        if (!observer)
            return;
        observer.disconnect();
        observer = undefined;
        window.removeEventListener('focus', check);
        document.removeEventListener('visibilitychange', check);
        document.removeEventListener('focusout', check);
    };
    const retire = () => { retired = true; stop(); };
    const eligible = () => active && !retired && !signal.aborted && ready();
    async function check() {
        if (busy || !eligible())
            return;
        busy = true;
        try {
            if (!won) {
                const response = await fetch(path, { signal, cache: 'no-store' });
                if (!response.ok)
                    return stop();
                if ((await response.json()).pending !== TOUR_EDITION)
                    return retire();
                if (!eligible())
                    return;
                won = await claim();
                if (!won)
                    return retire();
            }
            if (!eligible())
                return;
            retire();
            show();
        }
        catch {
            stop();
        } // Retry on the next visit, never on each UI update.
        finally {
            busy = false;
        }
    }
    signal.addEventListener('abort', retire, { once: true });
    return {
        visit(inMainChat) {
            if (retired || signal.aborted || active === inMainChat)
                return;
            active = inMainChat;
            if (!active)
                return stop();
            window.addEventListener('focus', check);
            document.addEventListener('visibilitychange', check);
            document.addEventListener('focusout', check);
            observer = new MutationObserver(check);
            observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'aria-hidden'] });
            void check();
        },
        replay(button) {
            if (signal.aborted)
                return;
            if (!retired && !won)
                void claim().catch(() => { });
            retire();
            show(button);
        },
    };
}
