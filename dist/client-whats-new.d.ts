/** A background client cannot spend the host's one-time claim. Check again
 * after both network round trips: the person might already be doing something. */
export declare function whatsNew(signal: AbortSignal, show: (button?: HTMLButtonElement) => void): {
    visit(inMainChat: boolean): void;
    replay(button: HTMLButtonElement): void;
};
