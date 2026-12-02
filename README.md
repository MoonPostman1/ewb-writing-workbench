# 升维写作台 v5.0

双击 `index.html` 即可打开完整项目。封面、画卷和写作台界面使用本地文件，支持 `file://`，无需构建、依赖安装或本地服务器。调用远程模型和打开 Pexels 搜索需要联网。浏览器直连模型接口时，服务端还需要允许当前页面来源的跨域请求。

两条写作轨道均提供本地离线引擎。在封面点击「开始使用」，进入上次使用的轨道。输入选题和素材后，可以在画布中选择拆解出的角度，也可以直接成稿。

首次使用在线模型时，进入工作台，点击右上角「API 配置」，填写自己的 API Key，测试连接后保存。Key 由当前浏览器在本地保存。未填写时，可以直接使用本地离线引擎。

重新打开网页或刷新后，两条轨道的选题、事件日期和正文从空白开始，写作角度区也会收起。打开「历史记录」中的文章时，可以恢复那篇文章的选题、日期和写作角度。

公众号自动配图默认关闭。开启前可在「API 配置」中填写 [Pexels API Key](https://www.pexels.com/api/)。配图需要联网，请求发送每处配图的搜索关键词。找图超时或失败时，正文仍可预览和导出。

## 项目地图

| 路径 | 全局对象 | 职责 |
| --- | --- | --- |
| `index.html` | — | 页面结构、封面和工作台、双轨预览、四个对话框、脚本加载顺序 |
| `README.md` | — | 文件地图、配置接口与替换说明 |
| `css/style.css` | — | 三种界面样式、响应式布局、观景模式、弹窗、精修浮动条和 Toast |
| `config/prompts.js` | `EWB.Prompts` | 双轨规范、风格、角度拆解与精修提示词 |
| `config/models.js` | `EWB.Models` | 三路模型、默认配置、Gemini 旧值迁移和字数档位 |
| `scenes/engine.js` | `EWB.SceneEngine` | Canvas 尺寸、帧循环、动效启停和主题注册 |
| `scenes/entry-scenes.js` | `EWB.EntryScenes` | 封面画卷 |
| `scenes/essay-scenes.js` | `EWB.EssayScenes` | 温馨随笔轨画卷 |
| `scenes/ai-scenes.js` | `EWB.AIScenes` | AI 时事轨画卷 |
| `core/api-router.js` | `EWB.ApiRouter` | 根据服务配置选择请求方式，解析模型响应并处理错误 |
| `core/wechat-format.js` | `EWB.WeChatFormat` | 微信公众号白底预览与复制排版 |
| `core/app.js` | `EWB.App` | 绑定界面，切换视图和轨道，协调设置、历史、生成与编辑 |

所有脚本通过 `window.EWB` 通信。加载顺序为 `config` → `scenes` → `core`，同组顺序以 `index.html` 为准。

## 工作台接口

- 轨道 ID 为 `ai` 和 `essay`。工作台根据 `body[data-track]` 展示对应预览，用 `mode-entry` 或 `mode-workbench` 切换页面。观景开关使用 `body.is-scenery`。
- 封面与工作台共用主题 ID `spring`、`summer`、`autumn`、`winter`、`christmas`、`spring_festival`，`auto` 表示随日历。画卷以 `body[data-scene-theme]` 中的实际主题渲染。
- 使用 `EWB.Prompts.getGuidelines(trackId)` 填充规范弹窗。
- `buildSystemPrompt(trackId, styleId)` 和 `buildDraftPrompt(input)` 组装成稿请求。`buildAnglePrompt(input)` 要求三个角度，每个包含 `angle_title`、`hook`、`elevation`。`buildRefinePrompt(input)` 按轨道和精修选项构造单段改写请求。
- `EWB.Models.createDefaultConfig()` 返回独立的三路配置，Key 初始为空。Gemini 的 `model` 为 `custom` 时，请求使用 `customModel`。DeepSeek 默认选用 `deepseek-flash`，也可选择 Flash 思考模式或 `deepseek-v4-pro`。旧版 Chat 和 Reasoner 设置分别迁移到 Flash 和 Flash 思考模式。[DeepSeek 官方模型列表](https://api-docs.deepseek.com/quick_start/pricing/)
- `EWB.Models.lengths[trackId]` 提供字数档位，`defaultLengths[trackId]` 提供默认档位 ID。选自定义档时，先验证正整数区间，再将最大字数传给 `getMaxTokens(maxWords)`。
- AI 时事轨的成稿包含 `title`、`body`、`titles`、`summaries` 和 `eventDate`。开启自动配图时，`imagePlan` 为四个图位提供编号、搜索词和图注。成功匹配的图片按正文位置插入。随笔轨使用 `title`、`body`。

## 单文件替换

1. 按上表找到目标文件，备份原件，将新版的完整内容以 UTF-8 保存到同一路径。
2. 保持 `index.html` 中的相对路径、脚本顺序和 `EWB` 挂载名称。替换配置时保留上述轨道、主题和档位 ID，以便兼容已有设置。
3. 保存后重新打开或刷新 `index.html`。替换画卷脚本后切换轨道与主题检查展现，替换提示词或模型配置后检查写作规范、默认模型和字数档位。
