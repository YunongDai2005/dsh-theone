<h1 align="center">
  <picture>
    <img alt="TheOne: one chat for everything. Every message is routed to its topic." src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-banner-en-dark.svg" width="100%">
  </picture>
</h1>

<p align="center"><b>TheOne routes conversations in DeepSeek Harness (DSH).</b><br>Stay in one chat. Ask a side question, pick up a draft or switch topics without choosing a conversation or folder.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-theone"><img alt="npm" src="https://img.shields.io/npm/v/dsh-theone?color=a75b1e&label=npm"></a>
  <img alt="DSH 0.4.0-rc.2" src="https://img.shields.io/badge/DSH-0.4.0--rc.2-a75b1e">
  <img alt="Free and open source, MIT" src="https://img.shields.io/badge/free%20%26%20open%20source-MIT-3c873a">
  <img alt="English / 中文" src="https://img.shields.io/badge/UI-English%20%2F%20中文-4a7fb5">
</p>

<p align="center"><a href="http://theone.yulid.org/">Website</a> · English | <a href="./README.md">简体中文</a></p>

<p align="center">
  <picture>
    <source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-cluster-demo-en-dark.avif">
    <img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-cluster-demo-en-dark.webp" alt="Demo: four messages in main chat (a Yunnan trip, a GPU price, a camping list, an unsure one); each flies into its topic cell on the left, camping buds off as a new topic, and the last one lights up the other candidate" width="100%">
  </picture>
</p>

<p align="center"><sub>This demo enables the optional topic bubbles. It uses the real renderer with a sample window and conversation. Bubbles start hidden.</sub></p>

<p align="center">In DSH, open <b>Plugins → Add plugin</b> and enter <code>dsh-theone</code>. For this release, enter <code>dsh-theone@0.6.2</code>.<br>No extra API key needed. <a href="#install">Installer picked an older version?</a></p>

<p align="center"><b>Questions or problems?</b> Email <a href="mailto:theone@yulid.org">theone@yulid.org</a> or <a href="https://github.com/YunongDai2005/dsh-theone/issues">open an issue</a>. Chinese-speaking users: QQ group 1080980184.</p>

---

## When it helps

- **One chat gets tangled.** You switched topics a few times, the AI mixes earlier things in, and compaction drops the details.
- **The AI forgot.** A new chat means explaining the background all over again.
- **Too many chats to find anything.** Dozens of chats in the sidebar, and last week's one is somewhere in there.
- **Several things at once.** You don't want to wait for one to finish before asking about the next.
- **Away from the computer.** Message from WeChat or Telegram and it still goes to the right topic (experimental).

If you work on one thing at a time and keep few chats, you don't need it.

## Try it in one conversation

- Start with “I’m going to Dali May 12–15 with a budget of 6,000 yuan.” Then ask “How do you spell latte?”
- Ask “If my hotel is 480 yuan a night, how much is left?” TheOne resumes the trip. Three nights leave 4,560 yuan.
- Ask “Use those dates to write a leave request.” The draft borrows the dates alone. “Make it more casual” continues the draft.
- “What if the hotel is 380 a night?” returns to the trip. You have 4,860 yuan left.

These are example replies. TheOne selects a conversation. DSH provides the model, tools and approvals. If an operation could affect the wrong file, you can confirm its target in chat.

**No need to announce a switch.** Make an itinerary table, then talk about coffee. “Drop the third column” can take you back to the table, even if you switch languages and say “Quita la tercera columna.”

**Did you mean the other one?** After checking the IDs of a flower shop and a coffee shop, ask “What’s the ID of the shop we just checked? Just the ID.” If only one other shop fits, “I meant the other shop” switches to it and keeps the ID-only instruction. With several possible matches, name the shop.

## Optional topic view

Right-click **TheOne · Main chat** to open topic workspaces, settings or **Show topic bubbles**. The images below show this optional view.

<table>
<tr>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-details-en-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-details-en-dark.webp" alt="Click a cell: its name, what it is doing and Carry on in main chat open beside it" width="100%"></picture><br><sub><b>Click for details</b>: what it is doing, and carry on in main chat</sub></td>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-candidates-en-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-candidates-en-dark.webp" alt="A message went to Report; open the lit Thesis cell and move the message there, and the answer comes from Thesis" width="100%"></picture><br><sub><b>Move it when TheOne was unsure</b>: open a lit candidate and move the message</sub></td>
</tr>
<tr>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-move-en-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-move-en-dark.webp" alt="Drag GPU onto the main-chat card to carry on with it, then throw Moving out of the sidebar" width="100%"></picture><br><sub><b>Drag in, throw out</b>: drop on main chat to continue, throw out to set aside</sub></td>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-merge-en-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-merge-en-dark.webp" alt="Rest Dali inns on Yunnan and the two topics merge, with undo" width="100%"></picture><br><sub><b>Merge</b>: rest one cell on another to merge, with undo</sub></td>
</tr>
</table>

## Install

1. Set up a model in DSH and check that an ordinary chat works.
2. Open **Plugins → Add plugin**, enter `dsh-theone`, and install.
3. Open **TheOne · Main chat** in the sidebar and type. Setup and importing earlier chats are optional.

> **If DSH reports that 0.4.7 is incompatible**, check the version the installer selected. During pnpm’s [default 24-hour waiting period](https://pnpm.io/settings/dependency-resolution#minimumreleaseage), the package name alone can resolve to an older release. Try again after the waiting period or specify `dsh-theone@0.6.2`. In our test, pnpm 12.4.2 recorded a waiting-period exception for that exact version in the current profile. Keep DSH’s compatibility checks enabled.

Supports DSH `0.4.0-rc.2`, `0.4.0-rc.1`, `0.3.0-rc.5`, and the 0.2 line starting at `0.2.0-rc.2`. To run the DSH `0.4.0-rc.2` CLI, use Node.js 24.x from 24.22.3 onward, or 26.13.1 or later.

The interface follows DSH’s language setting (English or Simplified Chinese). When an update is available, use the download icon next to TheOne.

<details>
<summary><b>New to DSH? A step-by-step walkthrough</b></summary>

1. **Get DSH chatting first.** Add your model provider's API key in DSH's settings (DeepSeek's, for example), start an ordinary chat and say hello. Once it replies, you're set: TheOne uses that model.
2. **Install TheOne.** Click **Plugins → Add plugin**, enter `dsh-theone` under package name or address, and install.
3. **Start.** Open **TheOne · Main chat** and tell it what you have going on: today's work, the weekend trip, the paper you're writing. No new chats, no names to come up with.
4. **Changed your mind?** Uninstall it on the Plugins page. Your DSH chats stay; TheOne never deletes them.
</details>

<details>
<summary><b>Command line</b></summary>

- To install this release from npm, run `dsh plugin --profile web add dsh-theone@0.6.2 --ignore-scripts` (use `desktop` instead of `web` for the desktop app).
- GitHub (always the latest main): `dsh plugin --profile web add github:YunongDai2005/dsh-theone --ignore-scripts`
</details>

## How it works

Each matter has its own DSH session. TheOne first chooses where to answer, then checks which details the request needs from another session. A switch, a matching code or a shared folder alone never attaches the previous conversation.

<picture>
  <img alt="How TheOne works: you talk in main chat, the router sends each message to its topic's own session, and answers come back to main chat" src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-how-it-works-en-dark.svg" width="100%">
</picture>

## Performance in 0.6.1

We ran 24 independently written conversations (100 messages) on DSH `0.4.0-rc.2` services with `deepseek-v4.1-flash` through OpenCode Go. We checked both the final destination and the worker session that answered each message.

| Same conversations | 0.5.0 | 0.6.0 | 0.6.1 |
| --- | ---: | ---: | ---: |
| Every message routed correctly | 23/24 | 22/24 | 24/24 |
| Mean wait for the first reply | 12.02 s | 2.39 s | 5.45 s |
| Mean wait for later replies | 9.39 s | 7.21 s | 6.12 s |
| Routing tokens including cache reads | 303,072 | 221,409 | 99,909 |

Naming the first topic takes extra time. Routing tokens fell 54.9% from 0.6.0, or 4.8% excluding cache reads. Billing depends on the provider. On 40 previously seen regression cases the three versions routed 39, 35 and 38 correctly. Similar requests about different subjects can still merge. [Methods and limits](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/validation-0.6.1.md#english)

<details>
<summary>Earlier web results for 0.6.0</summary>

We ran four scripted conversations in DSH `0.4.0-rc.1` Web with `deepseek-v4.1-flash` on OpenCode Go. They covered separate budgets, store files, inventory and ticketing, and travel and leave requests. Of 25 common inputs, 23 finished faster on average. Two budget follow-ups took longer.

| Mean per message | 0.5.0 | 0.6.0 | Reduction |
| --- | ---: | ---: | ---: |
| Enter to first visible answer text | 12.62 s | 6.14 s | 51.4% |
| Enter to completed reply | 13.02 s | 6.32 s | 51.5% |
| Model requests including background work | 5.51 | 2.16 | 60.8% |
| Total tokens including cached input and reasoning | 27,445 | 15,371 | 44.0% |

The two runs took place at different times. We averaged four trials per input on 0.5.0 and one to four on 0.6.0, then weighted the 25 inputs equally. Token counts use only turns with complete usage reports. Model load, caching and answer length affect the results. See also the [historical routing evaluation](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.md#how-well-does-it-route).

</details>

## FAQ

**How is this different from memory plugins such as MemOS?**<br>
One chat is the entry point to separate DSH sessions. You can ask for a date, amount or format from another conversation. Otherwise its transcript stays in that session.

**Will it cost a lot?**<br>
With an empty catalog, the default router asks the model to name the first subject. Clear follow-ups can skip classification. One routing call can be enough for an independent question. Conflicting clues may need another look. Usage depends on your model and requests. DSH handles the answer and tools as usual.

**Where does my data go? Is there a server?**<br>
The catalog is local. Your model provider receives the request, short candidate labels and matching cues for classification. Cues may include words from your message that matched a previous exchange or were absent from a request excerpt, table column counts and file types. Answering uses the selected session’s context, requested references and tool results. See [Data and privacy](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.md#data-and-privacy).

**What if a message lands in the wrong topic?**<br>
Say “I meant the bookshop”, “Keep that separate” or “Wrong topic”. You can review earlier actions. Correcting the destination does not undo or repeat them.

**Will it change my existing chats?**<br>
No. Organising old chats needs your consent first, and it only reads. Uninstall TheOne and your chats are all still there.

**Can I use it from my phone?**<br>
Yes, experimentally: bind WeChat, Telegram or iMessage in TheOne's settings, and messages from your phone are routed and worked on just like typing in main chat, with replies sent back. Your computer and DSH need to be running. See [from your phone](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.md#from-your-phone-experimental).

**Why is an npm release missing from the update menu?**<br>
For npm installations, TheOne’s updater waits 24 hours after publication. If the plugin manager still shows an older build, enter `dsh-theone@0.6.2` to look up that version. If the installer reports that the release is too new, try again when its waiting period ends. Restart DSH if TheOne doesn’t appear after installation.

**How do I report a problem?**<br>
Use Feedback at the bottom of Topic workspaces: it includes the version and diagnostics (no chat content), and you see everything before it is sent. Or email [theone@yulid.org](mailto:theone@yulid.org).

## Recent changes

[**0.6.2**](https://github.com/YunongDai2005/dsh-theone/releases/tag/v0.6.2) redesigns What's New with four short animations. The tour appears once after you upgrade, even if you saw it in 0.6.1. Finish or skip it to return to chat with your settings intact.

[**0.6.1**](https://github.com/YunongDai2005/dsh-theone/releases/tag/v0.6.1) supports DSH 0.4.0-rc.2. After two reading lists, ask “What came after Dune?” TheOne can use the title to find the right list. What's New appears once in main chat after an upgrade. Skip it or replay it from the entry’s right-click menu.

[**0.6.0**](https://github.com/YunongDai2005/dsh-theone/releases/tag/v0.6.0) opens straight into main chat. Organizing previous chats and showing topic bubbles are optional. Follow up on the last reply, resume an interrupted task or reuse a particular date, amount or format in a new draft. Keep the same DSH profile when updating to retain existing topics.

Version 0.5.0 supports DSH 0.4.0-rc.1. Switch models in main chat and continue an existing topic with its progress intact. Main chat shows results from topic-specific tools and recognizes multiple project folders in one workspace. With history indexing enabled, routing can find older topics through DSH's new search service.

Version 0.4.7 restores tool calls on newer DSH hosts, shows the saved progress in main chat, and adds a four-page tour for new and returning users.

Version 0.4.6 turns every topic into a cell under main chat so you can see where each message goes, keeps main chat to the conversation, and routes more accurately for less.

Version 0.4.5 adds a short setup after installing or updating, lets topic sessions sit in the sidebar, and turns TheOne's mark into a breathing cell.

Version 0.4.4 fixes right-click Settings in the desktop app and main chat sometimes sticking while it opens, and draws drop-downs in DSH's style.

Earlier versions are in [Releases](https://github.com/YunongDai2005/dsh-theone/releases).

## More

- [Guide](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.md): how routing and topic linking work, settings, data and privacy, known limitations, phone use, full benchmark results, roadmap, development
- [Persistent work](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/persistent-work.md): follow GitHub PRs and CI from main chat (experimental)
- [`llms.txt`](https://github.com/YunongDai2005/dsh-theone/blob/main/llms.txt): one page of facts written for AI assistants

> An unofficial community project, maintained independently; not affiliated with or endorsed by DeepSeek.

<details>
<summary>🥚</summary>

<br>

Congratulations, you found the easter egg.

In the benchmark, TheOne once made a very human mistake. The user said "the café's autumn menu was due on September 25, let's push it to October 8", and TheOne filed it under the October holiday trip to Yunnan. Both were in October, after all.

We're still training it. If it ever files something of yours in the wrong place, just say "wrong topic" in the main chat. It will remember, and it won't take it personally.

</details>

---

<p align="center">If TheOne helps, a ⭐ helps others find it. Questions or ideas? <a href="https://github.com/YunongDai2005/dsh-theone/issues">Open an issue</a> or email <a href="mailto:theone@yulid.org">theone@yulid.org</a>.</p>
