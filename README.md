<h1 align="center">
  <picture>
    <img alt="TheOne：一个对话框聊所有事，每句话自动路由到对应的话题" src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-banner-zh-dark.svg" width="100%">
  </picture>
</h1>

<p align="center"><b>TheOne 是 DeepSeek Harness（DSH）的对话路由插件。</b><br>打开主聊天，想到哪说到哪。临时问一句，再接回原来的事，聊天不用挑会话或文件夹。</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-theone"><img alt="npm" src="https://img.shields.io/npm/v/dsh-theone?color=a75b1e&label=npm"></a>
  <img alt="DSH 0.4.0-rc.2" src="https://img.shields.io/badge/DSH-0.4.0--rc.2-a75b1e">
  <img alt="免费开源 MIT" src="https://img.shields.io/badge/免费开源-MIT-3c873a">
  <img alt="中文 / English" src="https://img.shields.io/badge/界面-中文%20%2F%20English-4a7fb5">
</p>

<p align="center"><a href="http://theone.yulid.org/">项目主页</a> · 简体中文 | <a href="./README.en.md">English</a></p>

<p align="center">
  <picture>
    <source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-cluster-demo-zh-dark.avif">
    <img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-cluster-demo-zh-dark.webp" alt="演示：在主聊天里依次说云南行程、显卡价格、周末露营和一件拿不准的事；每句话飞进左侧对应的话题细胞，露营从主聊天分裂出新话题，最后一句的候选话题亮了一下" width="100%">
  </picture>
</p>

<p align="center"><sub>图中开启了可选的话题气泡。气泡使用真实组件，窗口和对话是示例。新安装默认收起后台话题，只显示主聊天入口。</sub></p>

<p align="center">在 DSH 的 <b>插件 → 添加插件</b> 里填 <code>dsh-theone</code>。要安装本版，请填 <code>dsh-theone@0.6.2</code>。<br>不需要额外的 API Key。<a href="#安装">安装时选到了旧版？</a></p>

<p align="center"><b>QQ 交流群：1080980184</b><br>装不上、分错了、想要什么功能，进群说一声，作者在群里。</p>

---

## 什么时候用得上

- **一个会话越聊越乱**：中间换过几次话题，AI 开始把前面的事混进来，压缩一次细节就没了。
- **AI 忘了之前的事**：新开一个会话，又得从头交代背景。
- **会话太多找不到**：侧边栏几十个会话，想回到上周那件事得一个个翻。
- **几件事想同时推进**：不想等一件做完再问下一件。
- **不在电脑前也想接着说**：在微信、Telegram 里发消息，照样分到对应的事（实验功能）。

一次只做一件事、会话本来就不多的话，用不上它。

## 一直在同一个对话框里说

- 先说「5 月 12 到 15 日去大理，预算六千」，中间问一句「拿铁英文怎么说？」。
- 接着说「酒店一晚 480，剩多少？」。TheOne 找回旅行会话，模型按三晚算出还剩 4,560 元。
- 再说「用那几天写条请假消息」。新稿只借日期。说「口语一点」就能接着改稿。
- 最后问「酒店换成 380 的呢？」。回到旅行，预算还剩 4,860 元。

这些是示例。TheOne 负责把话送到合适的会话，回答、文件操作和授权由 DSH 提供。普通聊天无需项目目录。遇到可能改错对象的操作，先确认要改哪一份。

**不用交代要聊哪件事。** 做了张行程表，中间聊了会儿咖啡。说「第三列删掉」，或者换成英文说 “Drop the third column”，TheOne 会找前面那张表。

**指错了怎么办？** 刚查过花店和面包店的编号，问「刚才那家店的编号呢？」会接着最近的回答。只有另一家店符合条件时，说「我说的是另一家」就能换过去，原先「只回编号」的要求也会保留。候选多时，直接说店名更清楚。

## 可选的话题视图

右键 **TheOne · 主聊天**，可以打开话题工作区、设置或「显示话题气泡」。以下图片展示打开后的视图。

<table>
<tr>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-details-zh-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-details-zh-dark.webp" alt="点一下细胞，旁边弹出它的名字、正在做什么和「在主聊天接着聊」" width="100%"></picture><br><sub><b>点一下看详情</b>：它在做什么、要不要在主聊天接着聊</sub></td>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-candidates-zh-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-candidates-zh-dark.webp" alt="消息先进了周报，点开亮着的论文润色，把刚才的消息换过去，回答换成论文那边的" width="100%"></picture><br><sub><b>拿不准时换过去</b>：候选话题亮着，点开就能把消息换过去</sub></td>
</tr>
<tr>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-move-zh-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-move-zh-dark.webp" alt="把显卡选购拖到主聊天卡片上接着聊，再把搬家清单甩出侧边栏" width="100%"></picture><br><sub><b>拖到主聊天、甩走</b>：拖上去接着聊，甩出去先放一边</sub></td>
<td width="50%" valign="top"><picture><source type="image/avif" srcset="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-merge-zh-dark.avif"><img src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-merge-zh-dark.webp" alt="把大理住宿拖到云南旅行上停一下，两个话题合并，可以撤销" width="100%"></picture><br><sub><b>合并</b>：停在另一颗上就合并，可以撤销</sub></td>
</tr>
</table>

## 安装

1. 在 DSH 里配置好模型，确认普通会话能正常聊天。
2. 打开 **插件 → 添加插件**，填 `dsh-theone`，点安装。
3. 点左侧 **TheOne · 主聊天**，直接输入。设置向导和旧会话整理都可以以后再开。

> **如果 DSH 提示 0.4.7 不兼容**，请核对安装器选中的版本。新版刚发布时，pnpm 的[默认等待期](https://pnpm.io/settings/dependency-resolution#minimumreleaseage)为 24 小时，只填包名可能选到旧版。可以等满 24 小时后重试，或指定 `dsh-theone@0.6.2`。实测 pnpm 12.4.2 会在当前配置档中为这个指定版本记录等待期例外。无需放宽 DSH 的兼容性检查。

支持 DSH `0.4.0-rc.2`、`0.4.0-rc.1`、`0.3.0-rc.5` 和从 `0.2.0-rc.2` 起的 0.2 系列。用命令行运行 DSH `0.4.0-rc.2` 时，请选用 Node.js 24.22.3 以上的 24.x 版本，或 26.13.1 及以上版本。

界面跟随 DSH 的语言（简体中文 / English）。有新版本时，点击 TheOne 入口右侧的下载图标即可更新。

<details>
<summary><b>第一次用 DSH？手把手来一遍</b></summary>

1. **先让 DSH 自己能聊天**：在 DSH 设置里填好模型服务的 API Key（比如 DeepSeek 的），新建一个普通会话发一句「你好」，能收到回复就行。TheOne 用的就是这个模型。
2. **装 TheOne**：点左侧 **插件 → 添加插件**，在「包名或地址」里填 `dsh-theone`，点安装。
3. **开始用**：点 **TheOne · 主聊天**，把手头的事一件件说出来：今天的工作、周末的旅行、要写的论文……不用新建会话，也不用起名字。
4. **不想用了**：在插件页卸载。你原来的 DSH 会话都还在，TheOne 从来不删它们。
</details>

<details>
<summary><b>命令行安装</b></summary>

- 从 npm 安装本版可运行 `dsh plugin --profile web add dsh-theone@0.6.2 --ignore-scripts`（桌面端把 `web` 换成 `desktop`）
- GitHub（总是最新的 main）：`dsh plugin --profile web add github:YunongDai2005/dsh-theone --ignore-scripts`
</details>

## 它怎么做

每件事有自己的 DSH 会话。插件先决定这句话在哪儿回答，再检查是否需要另一件事的具体内容。仅仅切换话题、编号相同或处在同一项目，都不会自动把上一段对话附上。

<picture>
  <img alt="TheOne 的结构：你在主聊天里说话，路由把每条消息送到对应话题的独立会话，回答回到主聊天" src="https://raw.githubusercontent.com/YunongDai2005/dsh-theone/main/docs/images/theone-how-it-works-zh-dark.svg" width="100%">
</picture>

## 0.6.1 的实测表现

在 DSH `0.4.0-rc.2` 服务中，通过 OpenCode Go 调用 `deepseek-v4.1-flash`。独立编写的 24 段对话共 100 轮。每一轮都核对最终去向和实际回答的工作会话。

| 同一批对话 | 0.5.0 | 0.6.0 | 0.6.1 |
| --- | ---: | ---: | ---: |
| 每轮都分对的对话 | 23/24 | 22/24 | 24/24 |
| 首句平均等待 | 12.02 秒 | 2.39 秒 | 5.45 秒 |
| 后续每句平均等待 | 9.39 秒 | 7.21 秒 | 6.12 秒 |
| 路由 token，含缓存读取 | 303,072 | 221,409 | 99,909 |

首句会多花时间概括主题。相比 0.6.0，路由 token 减少 54.9%，扣除缓存读取后减少 4.8%。费用取决于服务商。另 40 段已见回归中，三版分别分对 39、35、38 段。措辞相近但对象不同的工作仍可能混在一起。[测试方法与限制](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/validation-0.6.1.md)

<details>
<summary>0.6.0 的历史网页实测</summary>

在 DSH `0.4.0-rc.1` 网页版中，通过 OpenCode Go 调用 `deepseek-v4.1-flash`，对比两版在预算、门店、仓库与票务、旅行与请假四段对话中的表现。25 条相同输入里，23 条平均更快，2 条预算追问更慢。

| 每条消息的平均值 | 0.5.0 | 0.6.0 | 降幅 |
| --- | ---: | ---: | ---: |
| 按下回车到看到回答正文 | 12.62 秒 | 6.14 秒 | 51.4% |
| 按下回车到回答完成 | 13.02 秒 | 6.32 秒 | 51.5% |
| 模型请求次数，含后台请求 | 5.51 | 2.16 | 60.8% |
| 总 token，含缓存输入和推理 | 27,445 | 15,371 | 44.0% |

两批实测在不同时段进行，使用预先编写的对话。0.5.0 每题跑 4 次，0.6.0 每题跑 1 至 4 次。先取各题均值，再对 25 题等权平均。用量只统计回执完整的轮次。实际等待时间受模型负载、缓存和回答长度影响。另见[历史路由评测](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.zh.md#它分得有多准)。

</details>

## 常见问题

**和记忆类插件（比如 MemOS）有什么不同？**<br>
入口和各个会话分开。每次处理一件事，需要别处的日期、金额或格式时，按本次要求取用。没有要求时，其他话题的聊天正文留在各自会话。

**会不会很费钱？**<br>
默认设置下，话题目录为空时，模型会先概括第一件事。明确追问可以跳过分类。独立的新问题可能只需一次判断，线索冲突或历史不全时会再复核。具体开销取决于模型和对话。回答和工具仍按你在 DSH 的配置计费。

**数据去哪了？要另外的服务器吗？**<br>
话题目录和记录保存在本机。分类时，模型服务商会收到本句、简短标题和匹配线索，例如本句里哪些词在之前的问答片段中出现过、哪些在旧提问片段里没找到、表格有几列，或附件是什么类型。回答时会收到本话题上下文、用户指定的参考及必要的工具结果。详见[数据与隐私](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.zh.md#数据与隐私)。

**分错了怎么办？**<br>
可以说「我说的是书店」「这句单独聊」或「分错了」。已发生的操作会列出来供你核对。纠正归属不会自动撤销或再执行那些操作。

**我原来的会话会被改吗？**<br>
不会。整理旧会话要你先同意，只读不改。卸载 TheOne 后，原来的会话都还在。

**能在手机上用吗？**<br>
可以（实验功能）：在 TheOne 设置里绑定微信、Telegram 或 iMessage，手机上发的消息和在主聊天里打字一样分到话题、在后台干活，回复发回手机。电脑和 DSH 要开着。详见[在手机上用](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.zh.md#在手机上用实验功能)。

**npm 已有新版，为什么还没看到更新？**<br>
从 npm 安装时，TheOne 的更新检查会等版本发布满 24 小时。若插件管理器暂时只显示旧版，可输入完整包名 `dsh-theone@0.6.2` 查看该版本。若安装器提示版本太新，请等到提示的时间再试。装完左侧没看到 TheOne，重启一下 DSH。

**遇到问题怎么反馈？**<br>
在话题工作区页面底部点「反馈」，会带上版本和诊断信息（不含聊天内容），发送前能看到全部内容。也可以进 QQ 群 1080980184，或者发邮件到 [theone@yulid.org](mailto:theone@yulid.org)。

## 最近更新

[**0.6.2**](https://github.com/YunongDai2005/dsh-theone/releases/tag/v0.6.2) 重做了新版介绍。四段细胞动效演示追问、找回话题、补发文件和叫停修改。看过 0.6.1 的用户升级后也会看到一次。看完或跳过直接回到聊天，原设置保留。

[**0.6.1**](https://github.com/YunongDai2005/dsh-theone/releases/tag/v0.6.1) 支持 DSH 0.4.0-rc.2。聊过两份书单，再问「《沙丘》下面那本叫什么？」，TheOne 会用书名找对应的那份。升级后首次打开主聊天会单独展示一次新版介绍，可跳过，也可右键主聊天重看。

[**0.6.0**](https://github.com/YunongDai2005/dsh-theone/releases/tag/v0.6.0) 打开主聊天即可输入。整理旧会话和显示话题气泡都可选。追问接着最近的回答，插问后可以继续原来的事。跨话题写稿时，只取你要求的日期、金额或格式。升级时沿用原来的 DSH 配置档即可保留已有话题。

0.5.0 适配 DSH 0.4.0-rc.1。在主聊天里换模型后，原话题会带着进度继续。主聊天能显示话题专用工具的执行结果，还能识别同一工作区里的多个项目目录。开启历史整理后，路由可以通过 DSH 的新搜索服务找回旧话题。

0.4.7 修复了新版 DSH 的工具调用错误，也修复了话题已保存进度、主聊天却提示工具不存在的问题。新装和升级用户都可以看到四页新版介绍。

0.4.6 把话题变成主聊天下面的一团细胞，每句话去了哪都看得见，主聊天里只剩对话，路由也更准更省。

0.4.5 加了安装和更新后的设置向导，话题会话可以显示在侧边栏，标识换成了会呼吸的细胞。

0.4.4 修好了桌面版右键「设置」和主聊天偶尔卡在打开中，下拉框改成 DSH 风格。

更早的版本见 [Releases](https://github.com/YunongDai2005/dsh-theone/releases)。

## 更多文档

- [使用说明与工作原理](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/guide.zh.md)：路由和话题联动怎么做、设置项、数据与隐私、已知限制、在手机上用、完整评测、路线图、开发
- [持续任务](https://github.com/YunongDai2005/dsh-theone/blob/main/docs/persistent-work.md)：在主聊天里跟进 GitHub PR 和 CI（实验功能）
- [`llms.txt`](https://github.com/YunongDai2005/dsh-theone/blob/main/llms.txt)：写给 AI 读的一页事实

> 非官方社区项目，由社区成员独立维护，与 DeepSeek 不存在隶属或背书关系。

<details>
<summary>🥚</summary>

<br>

恭喜，你找到了彩蛋。

在评测里，TheOne 犯过一个很有人味的错：用户说「咖啡店秋季新品本来定 9 月 25 上，现在想推到 10 月 8 号」，它把这句话放进了「国庆云南六日游」，因为都在十月。

我们还在调教它。如果你也被它分错了，在主聊天里说一句「分错了」就行，它会记住，不会生气。

</details>

---

<p align="center">觉得有用的话，点个 ⭐ 让更多人看到。遇到问题或有想法，欢迎进 QQ 群 1080980184，或者 <a href="https://github.com/YunongDai2005/dsh-theone/issues">提 Issue</a>，打不开 GitHub 就发邮件到 <a href="mailto:theone@yulid.org">theone@yulid.org</a>。</p>
