# TheOne 0.6.1 验证记录

[English](#english)

## 怎么测

独立评审者在没看代码、开发题和成绩的情况下编写了 24 段合成对话，共 100 轮。先封存输入和评分规则，确定实现后再运行。每段从空白会话开始，三版分批轮换顺序。每次只交给插件当前用户消息。没有把标签、后续问题、答案、用户私人聊天或其他版本的输出交给被测模型。

通过 OpenCode Go 实际调用 `deepseek-v4.1-flash` 做分类和回答。对比 npm 上的 0.5.0、0.6.0 和 0.6.1 候选包。用 DSH 0.4.0-rc.2 的会话、工具、模型和持久化服务直接加载三版运行文件，工作提示相同。旧两版声明的支持范围止于 rc.1，另在 rc.1 完整网页上用三版交叉验证。

## 结果

| 同一批对话 | 0.5.0 | 0.6.0 | 0.6.1 |
|---|---:|---:|---:|
| 全部轮次的最终去向和回答会话都正确 | 23/24 | 22/24 | 24/24 |
| 逐轮去向和回答会话都正确 | 98/100 | 98/100 | 100/100 |
| 先后交给两个工作会话的消息 | 1 | 2 | 0 |
| 逐轮语义符合 | 99/100 | 99/100 | 100/100 |
| 路由、语义整段通过且无可见越界 | 20/24 | 22/24 | 24/24 |
| 同时满足全部格式要求 | 17/24 | 21/24 | 22/24 |
| 路由调用 | 109 | 85 | 103 |
| 路由 token | 303,072 | 221,409 | 99,909 |
| 其中缓存读取 | 168,448 | 151,936 | 33,792 |
| 路由 token 扣除缓存读取 | 134,624 | 69,473 | 66,117 |
| 全部模型 token | ≥761,585 | 407,419 | 286,702 |
| 首轮平均等待 | 12.02 秒 | 2.39 秒 | 5.45 秒 |
| 后续平均等待 | 9.39 秒 | 7.21 秒 | 6.12 秒 |
| 每轮平均等待 | 10.02 秒 | 6.06 秒 | 5.96 秒 |
| 每轮中位等待 | 9.26 秒 | 5.01 秒 | 5.75 秒 |

按每段内首次出现的顺序给话题和工作会话编号，分别核对最终路由、持久事件、模型流和主聊天答复。更严格地要求每一轮只交给一个工作会话，整段通过的数量为 23、21、24。回答由独立评审者按每段重新乱序的匿名记录打分。0.5.0 的两段可见越界分别涉及带出别的任务和说出内部分类判断。0.6.1 有两段未通过格式要求。单轮答案正确不能证明上下文隔离。

等待时间从提交到宿主空闲并完成提取，不含网页绘制。0.6.0 有一段的首句在等待 143.17 秒后连接失败，未收到答复。记录中断并原样重跑该段，上表只计首次完整执行。0.5.0 有两个非路由请求缺少用量回执，全部模型用量为已知下限。总量包含输入、缓存读写、输出和内部重试。服务商的实际计费取决于套餐与缓存价格。

## 局限和交叉检查

- 这是一批小样本。此前三个候选未达到各自的路由门槛，使用过的对话转为回归材料。40 段旧回归分别分对 39、35、38 段。换 `glm-5.3-flash` 复跑其中四段，分别为 3、2、2 段。用词高度相似但属于不同对象的请求仍会误并。换交付形式后仍需原来决定的任务也会误拆。部分旧的本机规则偏向中文和英文。
- 在完整网页中插问后调整原表格，再读取真实文件，rc.1 上三版和 rc.2 上候选均通过。使用隔离的临时文件验证补发附件和叫停。三版都能把约定的文件交回原任务。执行前要求暂停和指出话题错了，旧两版在这两次试验中仍各写入一次，候选均未写入。无法保证撤回已经执行的操作。
- 四轮交替提问中，0.5.0 有三轮的分类输入、两轮的目标工作会话输入含另一件事的测试标记。后两版均未观察到。三版的可见回答都未出现无关标记。该探针只检查指定标记。

## English

An independent reviewer wrote 24 synthetic conversations with 100 messages before seeing the implementation, development cases or results. We locked the scenarios and rubric, fixed the build, then rotated version order in batches. Each conversation started from an empty profile. The tested models received no expected destinations, future turns, reference answers or private chat logs.

We ran the 0.5.0 and 0.6.0 npm builds and the 0.6.1 candidate directly on DSH 0.4.0-rc.2 services. Routing and answers used real `deepseek-v4.1-flash` calls through OpenCode Go. The older packages declare support through rc.1. We also ran all three in the full rc.1 web host.

| Same conversations | 0.5.0 | 0.6.0 | 0.6.1 |
|---|---:|---:|---:|
| Every final destination and answering session correct | 23/24 | 22/24 | 24/24 |
| Individual messages correct | 98/100 | 98/100 | 100/100 |
| Messages handled by two workers in succession | 1 | 2 | 0 |
| Replies meeting the semantic requirements | 99/100 | 99/100 | 100/100 |
| Entire conversation correct in routing and meaning, with no visible spillover or internal routing text | 20/24 | 22/24 | 24/24 |
| Also meeting all format requirements | 17/24 | 21/24 | 22/24 |
| Routing calls | 109 | 85 | 103 |
| Routing tokens | 303,072 | 221,409 | 99,909 |
| Cache reads within routing tokens | 168,448 | 151,936 | 33,792 |
| Routing tokens excluding cache reads | 134,624 | 69,473 | 66,117 |
| Total tokens | ≥761,585 | 407,419 | 286,702 |
| Mean first turn | 12.02 s | 2.39 s | 5.45 s |
| Mean later turn | 9.39 s | 7.21 s | 6.12 s |
| Mean turn | 10.02 s | 6.06 s | 5.96 s |
| Median turn | 9.26 s | 5.01 s | 5.75 s |

We numbered topics and worker sessions in order of first appearance and checked stored events, model streams and visible replies. Requiring a single worker to receive each message gives 23, 21 and 24 correct conversations. The reviewer graded anonymized outputs with version order shuffled separately for each conversation. Two replies on 0.5.0 showed unrelated task details or internal routing text. Two conversations on 0.6.1 failed a formatting constraint. A correct answer alone cannot establish isolation.

Time runs from submission to idle and the end of extraction, excluding browser rendering. One first turn on 0.6.0 failed with a connection error after 143.17 s and no reply. We logged the interruption and repeated that conversation unchanged. The table uses the first completed runs. Two non-routing calls on 0.5.0 lacked usage reports. Its token total is a lower bound. Totals include input, cache reads and writes, output and internal retries. Billing depends on the plan and cache pricing.

### Limits and cross-checks

- Three earlier candidates missed their respective routing targets. Previously used conversations became regression cases. The three builds routed 39, 35 and 38 of 40 such cases correctly. Repeating four on `glm-5.3-flash` gave 3, 2 and 2. Nearly identical instructions for different subjects can merge. A new output format can split work that still needs a previous decision. Some legacy shortcuts favor English and Chinese.
- All three builds in the full rc.1 web host and the candidate on rc.2 returned to a table after a detour and read a real file. In separate tests with temporary files, all three delivered a promised upload. Each older version still wrote once in each of two trials when interrupted just before execution. The candidate stopped both writes. Operations already in progress may be irreversible.
- In four interleaved turns, markers from another topic appeared in three routing inputs and two worker inputs on 0.5.0. We observed none in the later builds or in any visible reply. This check only detects the chosen markers.
