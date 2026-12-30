# TheOne guide: how it works, settings and data

[← Back to the README](../README.en.md)

**Contents**

- [How it works](#how-it-works)
- [Settings](#settings)
- [Data and privacy](#data-and-privacy)
- [Known limitations](#known-limitations)
- [From your phone (experimental)](#from-your-phone-experimental)
- [How well does it route?](#how-well-does-it-route)
- [What's next](#whats-next)
- [Development](#development)

## How it works

**Open main chat and type**

A fresh installation hides background sessions, bubbles and routing notices. Right-click TheOne in the sidebar to open topic workspaces, show the bubbles or run setup. Existing installations retain their layout. DSH still handles its own first-run prompts and model setup.

**Where the message goes**

- Check the weather while drafting a report. “What about tomorrow?” follows up on the forecast. “Make the last paragraph less formal” edits the report. No switching command is needed.
- “The shop we just checked” refers to the last reply you saw in main chat. A background task finishing later does not change the focus. Explicit replies, manual selections, pending questions and approvals have their own handling.
- A detail from an earlier answer can take you back to it after a detour or a change of language. If several results still fit, TheOne may ask which one you mean.
- A file sent on its own can reach the task waiting for it. With no other candidate it usually stays in the current topic. If the router finds no match and no task is waiting, the file gets a separate session. Uploading a file grants no permission to make changes.
- With default settings and an empty catalog, the router asks the selected model for a short subject. This can add time to the first answer. Later requests can use that subject without sending the opening message again. Clear follow-ups and direct replies may skip classification. Conflicting clues can trigger a review. A service failure falls back to local rules. `THEONE_ROUTER_MODE=rules` turns off model classification. DSH still uses a model for answers.
- “I meant the other shop” can correct a previous message. Switching views and automatic rerouting do not teach keywords. Moving a message or explicitly choosing a destination can inform future corrections. TheOne does not automatically repeat or undo earlier actions.

**Which details travel**

- Switching topics, a matching code, a shared folder or a manual link alone does not send the recent transcript, another topic’s summary or its rules.
- “Use those dates to write a leave request” asks for dates alone. “Use the previous format” borrows recognizable headings, list structure or a table layout. Comparing two quotes needs two identifiable, permitted amounts. Asking to rewrite the previous reply can bring over that visible text.
- Temporary references last for one request. You can keep editing the resulting draft. Source updates do not automatically change the draft. Cross-topic tool queries see only the supplied fields. Each topic can search its own history.
- Privacy, unlinking and switching off sharing block further references. TheOne filters affected answers and compaction summaries from subsequent model input. It also withholds old references of uncertain origin. You may need to restate details.
- Independent files use the requested project or the DSH default workspace. A reference never selects the destination folder. When the target is uncertain, the question in chat identifies the object. A different destination, tool or execution requires a new check. DSH permissions still apply.

**Topic workspaces**

This optional view lets you check progress, open sessions, adjust groups or sharing, and opt into organizing previous chats.

![TheOne main chat and topic workspaces](https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-topic-workspaces-en.png)

## Settings

Open DSH Settings and choose **TheOne**, or right-click **TheOne · Main chat** in the sidebar and choose **Settings**. Restart DSH after changing history indexing or experimental settings. Other changes apply when saved.

After you upgrade to 0.6.2, the revised What's New appears automatically once in main chat, even if you saw the 0.6.1 tour. Finish or skip it to return to chat with your settings intact. To replay it, right-click **TheOne · Main chat** and choose **What's New**. New installations open straight into chat.

| Setting | What it does |
| --- | --- |
| Session visibility | New installations keep topic sessions out of the sidebar. Turn hiding off to show them. |
| Topic notices | Hidden by default. Can be shown on switches or on every message. |
| Linking scope | On request (default), same workspace only, or off. |
| Model | Follow DSH (default) or pin the background model from any model configured in DSH; a pinned model takes precedence over main chat's selector |
| Routing | LLM decision (default) or rule-based |
| History catalog | Organizing older conversations requires opt-in. Turning the catalog off keeps previously organized entries. |
| Limits | Topic descriptor length; reply length per background step, thinking included |
| Manual catalog file | Optional JSON file of hand-written topics, imported when saved (under **Advanced**) |
| Experimental | At the bottom of the settings, all off by default, applying after a DSH restart: **Share confirmed facts** (topics share only facts the user confirmed, with version and source), **Record facts automatically** (one small model call after each turn records facts a topic left out), **Ongoing tasks** (follow a GitHub PR's checks and hear in main chat when they change; while off, the sidebar has no **Ongoing tasks**) |

The database location and entry identifier switch TheOne to different data, so they are set only through environment variables: `THEONE_DATABASE_PATH` and `THEONE_GATEWAY_KEY`. Also optional: `THEONE_CONTEXTS_PATH` and `THEONE_WORKER_PROVIDER` / `THEONE_WORKER_MODEL` (set both).

## Data and privacy

- DSH stores chats and tool events locally. TheOne stores the catalog, progress and routing decisions in `$DSH_HOME/theone/contexts.db` and companion files.
- The routing provider receives your message, short labels and matching cues. With automatic linking it can see which words in your current message occurred in recent visible requests or replies, normally across up to six topics. It may also see pending uploads, spelling distances, list lengths and column counts. If some words match, it may also see up to four words from your current message that did not match the redacted excerpt of a previous request. Labels and matches may reveal the subject. Private or disconnected topics and disabled linking suppress the corresponding labels and recent result cues.
- TheOne keeps titles it takes directly from a request or a file name out of later classifications. It checks generated titles for an exact or shortened copy of the opening words. Filtering cannot catch every sensitive detail.
- Classification uses attachment types and omits file contents and recent transcripts. The selected session receives the user’s upload and uses context and tools as configured in DSH.
- Common keys, email addresses and other patterns are redacted from classification text and temporary references where possible. Redaction is incomplete. DSH still handles raw user input, attachments and tools.
- Restrictions apply to later model requests. Original events, visible replies, prior requests and previous file changes remain.
- Opening settings can fetch the [notice file](https://yulid.org/theone/notice.json) when notices are enabled.
- **Feedback** (bottom of Topic workspaces, or **Report a problem** on a message under Recent topic routing) sends only when you press Send, and shows everything it would send first. By default it holds versions, settings and routing error codes and timings, no chat content; for one message, its text and reply are added only if you tick the box. Reports go to `feedback.yulid.org`, are used only to look into problems and are deleted after 90 days; to have one deleted sooner, email theone@yulid.org with its id.
- When main chat grows long, DSH compacts it through TheOne: frequently used topics keep longer summaries and their latest turns, rarely used ones keep a short status. This makes no model call.
- Updates are installed by DSH's plugin manager and reload TheOne in place; a DSH without plugin hot reload applies them at the next restart.

## Known limitations

- Resolving corrections and references across languages depends on the selected model. A recognized pause can block further changes during the running turn. TheOne cannot guarantee cancellation of an operation already dispatched.
- Telling whether a message sent during a reply is about that reply needs the routing model; with rules-only routing, every such message joins the reply, as before.
- New files without a project use the DSH default workspace, with the plugin’s `gateway` directory as a fallback. Earlier sessions retain their own directories. DSH controls opaque shell commands and external tools.
- This version handles one deliverable at a time. It does not split independent operations automatically. Field recognition uses bounded patterns and recent visible text. Relative dates, ambiguous values, retractions and long passages can require additional input. Separate conversations can still share a filesystem.
- Main chat stores copies of tool calls, so its log grows with use; entry-log rotation is not implemented yet.
- Only one DSH process should use a database at a time.
- Image output is not forwarded yet; there is no vector search; a topic cannot be split in two yet (a merge can be undone).
- The tool cards in main chat only show the tools the topic is using; nothing runs a second time. This relies on TheOne sitting first in DSH's tool pipeline; if another plugin also places itself first, it may see these display-only copies, but each tool still runs once.

## From your phone (experimental)

Talk to main chat away from your computer: bind a messaging app in **TheOne Settings**, and what you send from your phone works like typing in main chat. It goes to its topic and runs in the background, and the reply comes back to your phone. Approvals and the AI's questions come too; answer with a number (no answer within 10 minutes declines). Main chat on your computer shows the same conversation. Only you are listened to; nobody else's messages reach main chat.

| App | How to bind | Notes |
| --- | --- | --- |
| WeChat | **Scan to bind** in Settings, then scan with WeChat on your phone | Uses Tencent's iLink interface (the same as the OpenClaw WeChat plugin), a private Tencent protocol; follow WeChat's terms |
| Telegram | Make a bot with @BotFather, paste its token in Settings, then scan the code (or send `/start <code>`) to pair | The token stays on your computer |
| iMessage | Mac only: enter the phone number or Apple ID you text from | Give the app running DSH Full Disk Access, and allow it to control Messages on the first reply |

Messages arrive only while DSH is running, not while the computer sleeps or DSH is closed. After a network drop or a restart it picks up where it left off, without losing or repeating messages.

## How well does it route?

See the [README](../README.en.md) for live model comparisons of recent releases. The **historical results** below cover 0.3.38. Routing inputs, card defaults and reference handling have changed, so the numbers are not directly comparable. InterleaveBench contains 50 simulated interleaved conversations with 2,466 messages. The table covers 40 development conversations.

| Approach | Messages routed correctly |
| --- | --- |
| TheOne 0.3.38, topic list given up front | **98.7%** |
| TheOne 0.3.38, starting from nothing and creating topics as it goes (your first day) | **96.3%** |
| TheOne 0.3.37 (one quick decision per message), topic list given up front | 92.9% |
| TheOne 0.3.37, starting from nothing | 90.1% |
| Keyword search (BM25), topic list given up front | 73.3% |
| No routing, everything in one chat | 44.5% |
| Keyword search, starting from nothing | 39.9% |
| A new topic for every message | 9.8% |

A few numbers worth knowing:

- These numbers were measured on 0.3.38.
- **On ten conversations kept aside while tuning**, starting from nothing: 97.1% (0.3.37: 90.7%).
- **One thing is split over 1.47 topics** on average (0.3.37: 1.80), and needless questions back to you dropped from 49 to 9.
- **A message landing in another thing's topic**, the mistake that hurts context most: 2.8% when starting from nothing. It is 1.5% with thinking on for every message, so this is what we work on next.
- **Topic cards** are not simulated in the table. With them (as in the plugin), starting from nothing: 96.9%, and 1.9% of messages land in another thing's topic.
- **What it costs:** about one message in six gets the second look; routing costs about $0.5 per thousand messages (one quick decision only: $0.41; thinking on for every message: $0.55), and topic cards add about $0.16.
- Data, code and scoring live in [`eval/`](../eval/README.md); reproduce it, or try another model. The full write-up, with confidence intervals, token use and what did not work, is in [`docs/routing-eval.md`](routing-eval.md) (Chinese).

The conversations are model-written from a script and this version has no assistant replies, so it measures whether messages are routed right, not everything about how chatting feels.

## What's next

Ongoing evaluation focuses on resuming work, borrowing specific details, and recovering from mistakes. We track missing information, unwanted transfers, clarification requests and the actual tool target. Share a redacted example in [Issues](https://github.com/YunongDai2005/dsh-theone/issues).

## Development

```sh
git clone https://github.com/YunongDai2005/dsh-theone.git
cd dsh-theone
npm ci --ignore-scripts
npm run typecheck
npm test
```

Tests use the real DSH runtime (AgentLoop, Session, SQLite, JSONL persistence, compaction) with a simulated model, and call no external API. `npm run pack:plugin` builds the install package; `npm run install:local` and `npm run start:local` run a separate DSH profile in `~/.dsh-theone`.

Service API: `ctx.theone.searchHistoryDetailed(contextId, query, limit)` searches a topic's reviewed history; `store.addSource(contextId, sessionId, { startSeq, endSeq })` attaches part of a session. Earlier acceptance records: [v0.1](plugin-v0.1.md) and [v0.2](plugin-v0.2.md).
