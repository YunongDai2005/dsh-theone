import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm';
export declare function displayOnly(): never;
/** A preset can add tools only to the Worker after the main step has captured
 * its declarations. Carry the reviewed presentation, never the tool body. */
export declare const TOPIC_RESULT = "theone_topic_result";
export declare function topicResultTool(): import("@deepseek-ai/dsh-tools").ToolDefinition;
/** Preserve the actual call and its streaming deltas whenever DSH declared it.
 * For a Worker-only name, keep its id (including approval correlation) and
 * put the original name and raw arguments in the display-only card. */
export declare function mirrorStream(chunks: AsyncIterable<StreamChunk>, tools: GenerateOptions['tools']): AsyncIterable<StreamChunk>;
