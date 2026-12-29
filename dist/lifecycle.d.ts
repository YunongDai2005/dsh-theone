/**
 * What a topic did with one message, read back from its own DSH session: whether its turn finished,
 * the reply it gave, and the steps that may have changed something. Used after a restart, when
 * TheOne's memory of the run is gone but the topic session (persisted by DSH) still has it all.
 */
/** Whether a tool may change files, run commands or send something (anything but reading and asking). */
export declare const changesSomething: (name: string) => boolean;
interface Event {
    type: string;
    seq: number;
    data: unknown;
}
export interface TopicTurn {
    /** The message reached the topic. */
    found: boolean;
    /** What the user asked, as the topic received it. */
    request: string;
    /** Its turn ended normally. */
    completed: boolean;
    /** The topic's last words in that turn. */
    reply: string;
    /** Steps that may have changed something, in plain words ("修改 src/a.ts", "运行 npm test"). */
    changes: string[];
    /** The topic session's first and last event of that turn. */
    startSeq?: number;
    endSeq?: number;
}
/** One step in a few words, from the tool's name and the arguments the model gave it. */
export declare function describeStep(name: string, args: string): string;
/**
 * The topic's turn for message `messageId` (or, when it arrived batched under another id, the
 * latest one carrying `text`), up to the next message from the user.
 */
export declare function topicTurn(events: readonly Event[], messageId: string, text?: string): TopicTurn;
/** What the topic is told the next time it works, about the message a restart cut off. */
export declare function resumeNote(turn: TopicTurn): string;
/** What a topic is told the next time it works, about a message that reached it by mistake. */
export declare const misrouteNote = "\u4E4B\u524D\u4EA4\u7ED9\u4F60\u7684\u6D88\u606F\u5206\u9519\u4E86\uFF0C\u5DF2\u7ECF\u8F6C\u5230\u5176\u4ED6\u8BDD\u9898\u3002\u5DF2\u6392\u9664\u7684\u5185\u5BB9\u548C\u7ED3\u8BBA\u4E0D\u8981\u6CBF\u7528\u3002";
export {};
