# DMCA 风险边界与相似案例

更新时间：2026-07-25

> 本文是基于 GitHub 已公开资料的工程风险分析，不是法律意见。DMCA 通知记录的是提交人的主张，
> 不是法院判决。GitHub 也说明：通知被公开并不意味着相关内容违法或用户有过错。

## 1. WeChat 通知中的明确风险

[2026-07-13 WeChat 通知](https://github.com/github/dmca/blob/master/2026/07/2026-07-13-wechat.md)
记录了腾讯方面的以下主张：

- 受保护范围不仅被描述为用户消息，还包括专有数据库框架、密钥派生和内存布局、数据库协议、
  表结构、索引设计与数据组织。
- 被投诉项目被指称使用技术来 “locate and extract Tencent’s encrypted database keys”，
  再借此访问受保护数据库设计。
- 通知援引的服务条款限制逆向工程、绕过安全功能、通过未经授权的第三方工具访问软件、
  以及操作软件运行时内存中的数据。
- 通知要求移除父仓库、fork、release 和附件，并要求防止
  “re-uploading or storage of similar content”。
- GitHub 的处理注释写明，该网络超过 100 个仓库，整张 1,464 仓库网络被纳入处理。

工程上应把以下内容视为高风险红线：

1. 从运行进程、内存、配置或账户材料中定位、导出或推导密钥。
2. 使用密钥、固定字节变换或其他算法还原受保护的数据库或媒体。
3. 解析或复制被主张为专有的数据库协议、表结构、索引设计或数据组织。
4. 重新上传已被通知指向的代码、镜像、fork、release、附件或仅改名的同类实现。
5. 宣传工具的主要用途是绕过技术措施，即使用户声称只处理自己的消息数据。

## 2. GitHub DMCA 库中的相似处理

以下都是通知提交人的主张；“进入处理”不等于法院确认侵权，也不保证仓库永久不可访问。

| 案例 | 通知指称的核心行为 | 对本项目的启示 |
| --- | --- | --- |
| [Google Widevine（2020）](https://github.com/github/dmca/blob/master/2020/11/2020-11-09-Google.md) | 绕过 DRM、获取内容密钥，并包含从 CDM 提取的私有 RSA 密钥；通知要求移除整个仓库及大量副本 | 密钥提取、内容还原和传播敏感密钥是典型高风险组合 |
| [bSmart DRM Remover（2024）](https://github.com/github/dmca/blob/master/2024/06/2024-06-20-bsmart.md) | 仓库被指包含 AES-128-CBC 密钥和还原数字教材资产的脚本；父仓库和 fork 被点名 | “只是一个脚本”或“只是提供密钥”并不会降低风险 |
| [EDRLab / Readium LCP（2025）](https://github.com/github/dmca/blob/master/2025/03/2025-03-28-edrlab.md) | 项目被指包含 master key，并可保存为不再受保护的电子书；通知要求仓库和 fork 关闭 | 输出无保护副本会显著强化规避用途证据 |
| [Nintendo / Suyu（2024）](https://github.com/github/dmca/blob/master/2024/09/2024-09-19-nintendo.md) | 通知列出大量 fork、mirror、backup 等仓库 | 改名、镜像、备份或迁移账号不是可靠规避手段 |

GitHub 也曾在收到新信息并修补有问题的引用后恢复
[youtube-dl](https://github.blog/news-insights/policy-news-and-insights/standing-up-for-developers-youtube-dl-is-back/)。
这说明平台会区分“可能有侵权用途”与“被设计为规避技术措施”，但必须依赖具体代码、默认行为和证据，
不能只靠免责声明。

## 3. 私有仓库不是免责区

[GitHub 私有仓库条款](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#e-private-repositories)
承诺把私有内容作为机密处理，但同时保留为了安全、自动扫描或人工审查已知违规内容、
维护服务完整性及履行法律义务而访问内容的权利。条款还写明，重复侵权者账户可能被终止。

因此，私有仓库可以降低公开传播范围，但不会让高风险代码免受 DMCA、平台规则或法律审查。

## 4. 当前仓库采取的边界

当前实现只做文件管理和标准格式识别：

- `.dat` 识别仅检查 JPEG、PNG、GIF、WebP 的公开文件魔数。
- 识别成功后返回原始文件流，测试会验证输出字节与输入完全相同。
- 非标准文件头返回 `422`，不尝试猜测、转换或还原。
- 不含密钥输入、密钥派生、固定字节变换、数据库正文读取、进程访问或内存扫描。
- 数据库、WAL 和 SHM 文件仅显示元数据且禁止删除。
- 代码仓库不包含真实微信数据、密钥、还原后的文件或用户目录标识。

这一边界能显著降低与上述通知所述行为相似的风险，但不能构成“绝对不会被投诉”的保证。

## 5. GitHub 的实际处理规则

根据 [GitHub DMCA Takedown Policy](https://docs.github.com/en/site-policy/content-removal-policies/dmca-takedown-policy)：

- 若通知称整个仓库侵权，GitHub 可能快速禁用整个仓库。
- 否则，仓库所有者通常会获得约一个工作日来删除或修改被点名内容。
- 未在期限内修改或通知 GitHub，仓库可能被禁用。
- 仓库所有者可以修改内容或提交反通知；具体权利应咨询律师。

## 6. 后续变更检查清单

任何提交若出现下列一项，都应停止上传并重新做法律与安全审查：

- 新增 `key`、`secret`、`memory`、`process`、`database body` 等输入或扫描路径。
- 新增 XOR、AES、SQLCipher 或私有格式还原逻辑。
- 新增导出消息正文、转换为无保护副本、批量抓取或自动化访问能力。
- 引入已被下架项目的源码、fork、补丁、模型产物或二进制。
- README、演示或发布说明把项目描述为“解密器”“破解器”或规避工具。
