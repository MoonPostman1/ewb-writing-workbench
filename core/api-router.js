(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const Models = EWB.Models;
  const storageKey = "ewb.v5.api";
  const retryDelays = [2500, 5000];
  const providerIds = ["gemini", "deepseek", "custom"];
  const offlineLabel = "本地离线引擎";
  const text = (value) => typeof value === "string" ? value.trim() : "";
  const countWords = (value) => (String(value || "").match(/[\p{L}\p{N}]/gu) || []).length;

  function normalizeConfig(value) {
    const saved = value && typeof value === "object" ? value : {};
    const base = Models.createDefaultConfig();
    return {
      provider: providerIds.includes(saved.provider) ? saved.provider : base.provider,
      smartRouting: saved.smartRouting !== false,
      googleSearch: saved.googleSearch === true,
      pexelsKey: text(saved.pexelsKey),
      gemini: Models.normalizeGeminiConfig(saved.gemini || base.gemini),
      deepseek: {
        model: Models.migrateDeepSeekModelId(saved.deepseek?.model),
        baseUrl: text(saved.deepseek?.baseUrl) || base.deepseek.baseUrl,
        key: text(saved.deepseek?.key)
      },
      custom: {
        displayName: text(saved.custom?.displayName) || base.custom.displayName,
        model: text(saved.custom?.model),
        baseUrl: text(saved.custom?.baseUrl),
        key: text(saved.custom?.key)
      }
    };
  }

  let cachedConfig = normalizeConfig(null);
  let sessionConfig = false;

  function loadConfig() {
    if (sessionConfig) return normalizeConfig(cachedConfig);
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
      if (raw) {
        cachedConfig = normalizeConfig(JSON.parse(raw));
        const normalized = JSON.stringify(cachedConfig);
        if (normalized !== raw) window.localStorage.setItem(storageKey, normalized);
      }
    } catch (error) {
      // 浏览器拒绝 file:// 存储时，继续使用会话中的配置。
    }
    return normalizeConfig(cachedConfig);
  }

  function saveConfig(value) {
    cachedConfig = normalizeConfig(value);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(cachedConfig));
      sessionConfig = false;
      return true;
    } catch (error) {
      sessionConfig = true;
      return false;
    }
  }

  function resolveRoute(options = {}) {
    const config = options.config ? normalizeConfig(options.config) : loadConfig();
    const override = text(options.modelOverride);
    const [preferredProvider, preferredModel] = override.split("/", 2);
    const automatic = options.trackId === "essay" ? "deepseek" : "gemini";
    const provider = providerIds.includes(preferredProvider) || preferredProvider === "offline"
      ? preferredProvider
      : config.smartRouting ? automatic : config.provider;
    if (provider === "offline") return { provider, model: "offline", label: offlineLabel };
    const saved = config[provider];
    let model = preferredModel || saved.model;
    let deepSeekOption;
    if (provider === "gemini") {
      model = model === Models.customModelId ? saved.customModel : model;
      model = model.replace(/^models\//, "");
    } else if (provider === "deepseek") {
      model = Models.migrateDeepSeekModelId(model);
      deepSeekOption = Models.providers.deepseek.models.find((option) => option.id === model);
      model = deepSeekOption?.apiModel || model;
    }
    return {
      provider,
      model,
      key: text(saved.key),
      baseUrl: saved.baseUrl,
      search: provider === "gemini" && options.trackId === "ai" && config.googleSearch,
      thinking: deepSeekOption?.thinking,
      label: deepSeekOption?.label || ((provider === "custom" ? saved.displayName : Models.providers[provider].label)
        + (model ? " · " + model : ""))
    };
  }

  function completionUrl(baseUrl) {
    let url;
    try { url = new URL(baseUrl); } catch (error) { throw new Error("请填写有效的 HTTPS Base URL。"); }
    if (url.protocol !== "https:" || url.username || url.password || url.hash || url.search) {
      throw new Error("Base URL 必须使用 HTTPS，且不能包含账号、密码、查询参数或锚点。");
    }
    const path = url.pathname.replace(/\/+$/, "");
    url.pathname = /\/chat\/completions$/.test(path) ? path : path + "/chat/completions";
    return url.href;
  }

  function requestSpec(route, system, prompt, maxTokens, json) {
    if (!route.model) throw new Error("当前服务尚未填写模型名。");
    if (Models.providers[route.provider].keyRequired && !route.key) throw new Error("当前服务尚未填写 API Key。");
    if (route.provider === "gemini") {
      const generationConfig = { maxOutputTokens: maxTokens };
      if (!/^gemini-4/i.test(route.model)) generationConfig.temperature = 0.65;
      if (json && !route.search) generationConfig.responseMimeType = "application/json";
      const body = {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig
      };
      if (route.search) body.tools = [{ google_search: {} }];
      return {
        url: "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(route.model) + ":generateContent",
        headers: { "Content-Type": "application/json", "x-goog-api-key": route.key },
        body
      };
    }
    const headers = { "Content-Type": "application/json" };
    if (route.key) headers.Authorization = "Bearer " + route.key;
    const body = {
      model: route.model,
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      max_tokens: maxTokens,
      stream: false
    };
    if (typeof route.thinking === "boolean") {
      body.thinking = { type: route.thinking ? "enabled" : "disabled" };
      if (route.thinking) body.reasoning_effort = "low";
    }
    if (json && route.provider === "deepseek") body.response_format = { type: "json_object" };
    return { url: completionUrl(route.baseUrl), headers, body };
  }

  function abortIfNeeded(signal) {
    if (signal?.aborted) throw new DOMException("已停止请求", "AbortError");
  }

  function wait(ms, signal) {
    abortIfNeeded(signal);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      function onAbort() {
        clearTimeout(timer);
        reject(new DOMException("已停止请求", "AbortError"));
      }
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  function readReply(provider, payload) {
    if (provider === "gemini") {
      const candidate = payload.candidates?.[0];
      if (candidate?.finishReason === "MAX_TOKENS") throw new Error("模型输出达到 token 上限。");
      return (candidate?.content?.parts || []).filter((part) => !part.thought).map((part) => part.text || "").join("");
    }
    const choice = payload.choices?.[0];
    if (choice?.finish_reason === "length") throw new Error("模型输出达到 token 上限。");
    const content = choice?.message?.content;
    return Array.isArray(content) ? content.map((part) => part.text || "").join("") : text(content);
  }

  async function request(route, system, prompt, maxTokens, options, json) {
    const spec = requestSpec(route, system, prompt, maxTokens, json);
    for (let attempt = 0; ; attempt += 1) {
      abortIfNeeded(options.signal);
      const controller = new AbortController();
      const cancel = () => controller.abort();
      options.signal?.addEventListener("abort", cancel, { once: true });
      const timeout = setTimeout(cancel, options.timeoutMs || 120000);
      let delay = 0;
      try {
        const response = await fetch(spec.url, {
          method: "POST",
          headers: spec.headers,
          body: JSON.stringify(spec.body),
          credentials: "omit",
          redirect: "error",
          signal: controller.signal
        });
        if ((response.status === 429 || response.status === 503) && attempt < retryDelays.length) {
          delay = retryDelays[attempt];
          response.body?.cancel().catch(() => {});
          options.onToast?.("HTTP " + response.status + "，" + delay / 1000 + " 秒后重试（" + (attempt + 1) + "/2）。");
        } else {
          if (!response.ok) {
            const hint = ({
              400: "请核对模型与请求参数",
              401: "请核对 API Key",
              403: "该 Key 无权调用此模型",
              404: "请核对模型名与 Base URL",
              429: "触发限流，重试已用完",
              503: "服务暂不可用，重试已用完"
            })[response.status];
            throw new Error("HTTP " + response.status + (hint ? " · " + hint : ""));
          }
          const reply = readReply(route.provider, await response.json()).trim();
          if (!reply) throw new Error("接口返回空内容。");
          return reply;
        }
      } catch (error) {
        abortIfNeeded(options.signal);
        if (controller.signal.aborted) throw new Error("连接超时。");
        if (error instanceof TypeError) throw new Error("无法连接服务。请检查网络、HTTPS 地址和服务端 CORS 设置。");
        throw error;
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener("abort", cancel);
      }
      await wait(delay, options.signal);
    }
  }

  async function testConnection(options = {}) {
    const route = resolveRoute({
      ...options,
      modelOverride: options.modelOverride || normalizeConfig(options.config || loadConfig()).provider
    });
    if (route.provider === "offline") return { model: offlineLabel };
    await request({ ...route, search: false }, "这是连接测试。只输出 OK。", "请回复 OK。", 1024, options, false);
    return { model: route.label };
  }

  function parseObject(raw) {
    try { return JSON.parse(raw); } catch (error) {
      const fenced = raw.match(/```(?:json)?\s*([\s\S]+?)```/i);
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      const candidate = fenced ? fenced[1] : start >= 0 && end > start ? raw.slice(start, end + 1) : "";
      try { return JSON.parse(candidate); } catch (parseError) { throw new Error("模型响应无法解析为 JSON。"); }
    }
  }

  function uniqueStrings(items, max) {
    return [...new Set(Array.isArray(items) ? items.map(text).filter(Boolean) : [])].slice(0, max);
  }

  function normalizeResult(kind, result, input) {
    if (kind === "angles") {
      const angles = (Array.isArray(result?.angles) ? result.angles : []).map(EWB.Prompts.normalizeAngle);
      if (angles.length !== 3 || angles.some((entry) => !entry.angle_title || !entry.hook || !entry.elevation)
        || new Set(angles.map((angle) => angle.angle_title)).size !== 3) {
        throw new Error("模型未返回三个包含立意、切口和落点的不同角度。");
      }
      return { angles };
    }
    if (kind === "refine") {
      const paragraph = text(result?.paragraph).replace(/\s*\n+\s*/g, " ");
      if (!paragraph) throw new Error("模型未返回精修后的段落。");
      return { paragraph };
    }
    const body = text(result?.body);
    if (!body) throw new Error("模型未返回正文。");
    const title = text(result.title) || text(input.topic) || "未命名";
    if (input.trackId === "essay") return { title, body };

    const subject = clip(text(input.topic) || title, 16);
    const titles = uniqueStrings([
      title, ...(Array.isArray(result.titles) ? result.titles : []),
      subject + "的产品账本", "重看" + subject + "的判断边界", subject + "的实操检查表"
    ].map((value) => clip(text(value).replace(/\s+/g, " "), 25)), 3);
    const summaries = uniqueStrings([
      result.summary, ...(Array.isArray(result.summaries) ? result.summaries : [])
    ].map((value) => clip(text(value).replace(/\s+/g, " "), 55)).filter((value) => Array.from(value).length >= 30), 3);
    const fallbackSummaries = [
      "围绕「" + subject + "」梳理产品机制、使用者的选择与团队成本，给出核对变化影响的实操办法。",
      "拆解「" + subject + "」背后的责任边界和验证条件，说明什么证据能支持下一步投入。"
    ];
    while (summaries.length < 2 && fallbackSummaries.length) {
      const candidate = fallbackSummaries.shift();
      if (!summaries.includes(candidate)) summaries.push(candidate);
    }

    const imagePlan = input.includeImages === false ? [] : normalizeImagePlan(result, input);
    return {
      title: titles[0], body, titles, summaries, summary: summaries[0],
      eventDate: validEventDate(input.eventDate) || validEventDate(result.eventDate),
      imagePlan,
      imageKeywords: imagePlan.map((entry) => entry.keyword)
    };
  }

  function validEventDate(value) {
    const date = text(value);
    if (!/^\d{4}(?:-\d{2}){0,2}$/.test(date)) return "";
    const [year, month, day] = date.split("-").map(Number);
    if (month !== undefined && (month < 1 || month > 12)) return "";
    if (day !== undefined) {
      const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (day < 1 || day > days[month - 1]) return "";
    }
    return date;
  }

  function pexelsUrl(value, hostname, pathPrefix) {
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && url.hostname === hostname && !url.port
        && !url.username && !url.password && url.pathname.startsWith(pathPrefix)) return url;
    } catch (error) {
      return null;
    }
    return null;
  }

  function normalizeStockPhoto(value) {
    const source = pexelsUrl(value?.src, "images.pexels.com", "/photos/");
    const page = pexelsUrl(value?.page, "www.pexels.com", "/photo/");
    return source && page ? { src: source.href, page: page.href, photographer: text(value.photographer).slice(0, 120) } : null;
  }

  function checkPhoto(url, signal) {
    if (signal.aborted) return Promise.resolve(false);
    return new Promise((resolve) => {
      const image = new Image();
      const finish = (ok) => {
        signal.removeEventListener("abort", cancel);
        image.onload = image.onerror = null;
        if (!ok) image.removeAttribute?.("src");
        resolve(ok);
      };
      const cancel = () => finish(false);
      signal.addEventListener("abort", cancel, { once: true });
      image.onload = () => finish(image.naturalWidth >= 1200);
      image.onerror = cancel;
      image.src = url;
    });
  }

  async function findIllustrations(plan, signal) {
    const key = loadConfig().pexelsKey;
    if (!key) throw new Error("请在 API 配置中填写 Pexels API Key。");
    abortIfNeeded(signal);
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal?.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, 14000);
    try {
      const results = await Promise.allSettled(plan.map(async ({ keyword }) => {
        const url = new URL("https://api.pexels.com/v1/search");
        url.searchParams.set("query", keyword);
        url.searchParams.set("orientation", "landscape");
        url.searchParams.set("per_page", "8");
        const response = await fetch(url.href, {
          headers: { Authorization: key }, credentials: "omit", redirect: "error", signal: controller.signal
        });
        if (!response.ok) throw new Error("Pexels 返回 HTTP " + response.status + "。");
        const result = await response.json();
        return Array.isArray(result.photos) ? result.photos : [];
      }));
      abortIfNeeded(signal);
      if (results.every((result) => result.status === "rejected")) throw results[0].reason;

      const used = new Set();
      const photos = await Promise.all(results.map(async (result, index) => {
        if (result.status !== "fulfilled") return null;
        for (const candidate of result.value.slice(0, 8)) {
          if (controller.signal.aborted) break;
          if (!(Number(candidate?.width) >= 1200 && Number(candidate?.height) >= 650)) continue;
          const source = pexelsUrl(candidate.src?.original, "images.pexels.com", "/photos/");
          if (!source || used.has(source.pathname)) continue;
          source.search = "";
          source.searchParams.set("auto", "compress");
          source.searchParams.set("cs", "tinysrgb");
          source.searchParams.set("w", String(Math.min(1800, candidate.width)));
          const photo = normalizeStockPhoto({ src: source.href, page: candidate.url, photographer: candidate.photographer });
          if (!photo) continue;
          used.add(source.pathname);
          if (await checkPhoto(photo.src, controller.signal)) return { ...photo, slot: plan[index].slot };
          used.delete(source.pathname);
        }
        return null;
      }));
      abortIfNeeded(signal);
      return photos.filter(Boolean);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
    }
  }

  const imageSubjects = {
    pricing: [
      ["subscription usage dashboard laptop", "界面如何展示已用额度与剩余空间"],
      ["billing analytics report desk", "从用量记录追到账单里的实际开支"],
      ["product pricing wireframe notes", "定价信息的位置改变用户的下一个选择"],
      ["product team reviewing cost spreadsheet", "团队对照用量、转化与投诉判断方案"]
    ],
    interaction: [
      ["content creator live streaming studio", "直播界面降低第一次互动的门槛"],
      ["mobile app interface usability test", "把点击兴趣与真实留存放在不同侧观察"],
      ["creator recording short video phone", "同一种模型能力可以有不同的用户入口"],
      ["product team reviewing retention metrics", "用行为记录判断交互能否延续增长"]
    ],
    workflow: [
      ["office team reviewing workflow board", "先分清自动化涉及的动作和交接角色"],
      ["customer support dashboard office laptop", "在操作台上区分建议和实际执行"],
      ["colleagues checking documents at desk", "保留人工复核与撤销入口"],
      ["operations team reviewing process report", "拿异常样本核对上线的边界"]
    ],
    general: [
      ["software product dashboard laptop", "先定位产品变化实际发生的地方"],
      ["product manager reviewing interface mockups", "从用户能感知的操作理解产品机制"],
      ["team comparing analytics reports desk", "并排核对数据和未确认的假设"],
      ["product team planning small pilot whiteboard", "为下一步试点留下可以复查的条件"]
    ]
  };

  function topicContext(input) {
    const topic = text(input.topic);
    const material = text(input.material).slice(0, 350);
    if (/计费|定价|账单|额度|配额/.test(topic + " " + material)) return "pricing";
    if (/破圈|直播|拟人|二次元|留存|轻社交/.test(topic + " " + material)) return "interaction";
    if (/自动化|交接|工作流|工具边界|办公工具|工单/.test(topic + " " + material)) return "workflow";
    return "general";
  }

  function normalizeImagePlan(result, input) {
    const fallback = imageSubjects[topicContext(input)];
    const entries = Array.isArray(result.imagePlan) ? result.imagePlan : [];
    const legacy = Array.isArray(result.imageKeywords) ? result.imageKeywords : [];
    const used = new Set();
    const englishPhrase = /^[a-z][a-z0-9'-]*(?: [a-z0-9][a-z0-9'-]*)+$/i;
    return fallback.map(([defaultKeyword, defaultCaption], index) => {
      const entry = entries.find((item) => item?.slot === index + 1)
        || (entries[index]?.slot == null ? entries[index] : null);
      const candidate = text(entry?.keyword || legacy[index]).replace(/\s+/g, " ");
      const choices = [candidate, defaultKeyword, ...imageSubjects.general.map(([keyword]) => keyword)];
      const keyword = choices.find((phrase) => englishPhrase.test(phrase) && !used.has(phrase.toLowerCase()));
      used.add(keyword.toLowerCase());
      const caption = text(entry?.caption).replace(/\s+/g, " ");
      return {
        slot: index + 1,
        keyword,
        caption: clip(/\p{Script=Han}/u.test(caption) ? caption : defaultCaption, 38)
      };
    });
  }

  function clip(value, limit) {
    const chars = Array.from(value);
    return chars.length <= limit ? value : chars.slice(0, limit - 1).join("") + "…";
  }

  function facts(input) {
    return text(input.material).split(/(?<=[。！？!?；;])\s*|\n+/u)
      .map((line) => line.trim().replace(/^[\s\-–•]+/, "").replace(/[。！？!?；;]+$/, ""))
      .filter((line) => countWords(line) > 4 && !/^(?:以下为虚构|仅用于示范写作)/.test(line));
  }

  function offlineAngles(input) {
    const topic = clip(text(input.topic) || "这件事", 27);
    const [first, second] = facts(input);
    const opening = (detail, fallback) => detail ? "从「" + clip(detail, 30) + "」写起。" : fallback;
    if (input.trackId === "essay") return {
      angles: [
        { angle_title: "同一个细节隔一段时间再看", hook: opening(first, "从眼前仍记得最清楚的一个动作起笔。"),
          elevation: "让当下和记忆并置，写出时间如何改变我看待那一刻的方式。" },
        { angle_title: "手边的物件替我辨认一段关系", hook: opening(second || first, "从当事人手边的一样东西以及触摸它的方式起笔。"),
          elevation: "由人与物的距离触及人与人的距离，最后留在物件或动静本身。" },
        { angle_title: "允许自己停在原来的地方", hook: opening(first, "写出「" + topic + "」里一个本想赶快做完却没有继续的瞬间。"),
          elevation: "从起初的催促写到能和自己相处的一瞬，用动作收束，不把和解说成道理。" }
      ]
    };
    const situations = {
      pricing: ["谁在为计费透明买单", "先看用户在付款前能看见哪些用量信息。", "结合预算可预期性、付费转化与解释成本，判断透明度在哪种条件下值得投入。"],
      interaction: ["谁从降低互动门槛获利", "先写第一次进入直播或轻社交界面时，用户敢做的第一个动作。", "拆开获客、重复使用和内容维护成本，评估新的交互有没有长期价值。"],
      workflow: ["谁承担自动化剩下的工作", "从工具给出建议后，谁需要核对或撤销它这一刻写起。", "把节省的执行时间与新增的审核和维护成本同账比较，找到真正影响交权的边界。"],
      general: ["谁承担产品变化后的成本", "核对改动落在实际流程的哪一步。", "梳理成本和收益在使用者、执行者、维护者之间怎么移动。"]
    }[topicContext(input)];
    return {
      angles: [
        { angle_title: situations[0], hook: first ? situations[1] + opening(first, "") : situations[1], elevation: situations[2] },
        { angle_title: "看起来更好，用户为何仍犹豫", hook: opening(second, "从「" + topic + "」里一个表面指标与真实行动可能背离的场景切入。"),
          elevation: "提出一个反常识解释，写清什么对照结果支持它、什么结果会推翻它。" },
        { angle_title: "把这次变化变成可复用的试点", hook: "从团队要不要上线、采购或扩大使用的决定切入。",
          elevation: "将素材转成可交给同事执行的对照条件、复核指标和暂停规则。" }
      ]
    };
  }

  const aiInvestigation = [
    "把同一种需求放到处理前、处理中和处理后三个时点观察。前一步留下的信息，决定后一步有没有余地改变选择。比较时把等待拆开：等待输入补齐、等待授权和等待结果出现，各自需要不同的处理方式。混在一个平均耗时里，哪一次交接出了问题就看不见了。",
    "试着把流程画成两张表。一张只列用户看得见的动作和反馈，一张按执行顺序列对应的系统状态。两张能按时间对齐，就能判断用户体验的变化来自实际机制，还是来自界面的措辞。若用户收到反馈时真实状态仍未更新，后续试点要单独记录这一类偏差。",
    "区分首次使用和已经熟悉规则的使用者。新人容易在信息不全时直接沿着默认步骤走，熟悉规则的人可能提前补齐条件。把两类样本合在一起会遮住差异。分开记录谁多做了一步、谁得到的解释不足，才能判断应该改入口、指引，还是改实际处理顺序。",
    "沿着一次失败反向复盘。先找到用户能感知的最后一个结果，再问哪一条状态已经写入、哪一步还能安全重做，以及同一输入再次到达时会不会多执行一次。这个过程会暴露成功路径看不到的成本，也能界定哪些保障应该在扩大试点之前完成。",
    "对商业判断有影响的，通常是工作落到了哪个角色身上。前台少做的录入可能变成后台多花的核对时间，低频流程省下的时间也可能无法摊薄维护成本。算账时把每次发生的成本与只在配置阶段发生的成本分开，再对比两种用量下哪一项最先改变排序。",
    "比较两个边界情况。第一个条件齐全，目标清楚，结果可以重复验证。第二个有缺项，涉及例外或必须和其他人交接。让两类情况用相同的成功标准接受检查，才看得出收益集中在哪一类工作里。边界类任务应先单独核算，不能用常规请求的通过率替它做决定。",
    "上线后的变化还取决于队列。一个步骤更快，可能让更多需求集中到下一步，而审核速度并未同时提高。把工作拆成到达、处理和复核三个阶段，连续观察各阶段的堆积和等待。只改善一个局部数字时，应确认总周转时间和修正成本是否也一起下降。",
    "有些变化只有回看原始记录才能发现。先固定同一类请求和相同的比较时段，再分别看系统给出的结果、工作人员做的修正、用户实际收到的反馈。三者如果指向同一个结论，判断有了初步依据。若只是一条链路改善，则要说明这个发现可适用的范围。"
  ];

  const aiSteps = [
    {
      title: "锁定比较基线",
      paragraphs: [
        "先选一类输入条件相近的真实任务，做一张由起点、结束状态、耗时和补做动作组成的记录。使用同一批材料，分别按原流程和新流程处理。执行者应该按同一条规则算完成，避免一个人记录提交，另一个人记录实际交付，最后在两个不同的终点上比较速度。",
        "开始时给每条记录附上可以复查的标识，并注明是谁在什么时候确认结束。若一次操作跨过多个角色，就让接收结果的人判断它能否继续使用。这个判断比执行者点击了完成更接近实际交付。两组使用不同结束条件时，应重新比较，先别用旧结果定下一步范围。",
        "把待解释的差异分成输入不同、工具动作不同和流程例外三类。先分析每类的两三个代表案例，再谈是否扩大样本。看到同一种额外操作反复发生，就能定位改动位置；如果差异分散到许多场景，应保留各类分项记录，继续核实输入是否真的可比。"
      ]
    },
    {
      title: "分级设置执行权限",
      paragraphs: [
        "按可撤销程度给常见动作分级。无状态变化的查询可以先验证准确性，能够撤回的写入需要试走恢复流程，难以逆转或涉及多人权益的动作应保持人工确认。执行前用真实规则标记每种动作的负责人、确认条件和撤回办法，再决定哪些入口能让用户直接使用。",
        "为高风险例外写下单独的转交规则。信息不足时记录缺的是哪一项，由谁补齐，什么时候再次判定。用户和执行者看到同一份待办理由，交接的成效才有观察依据。检查信号是转交之后是否少了重复询问，原来的事项又能否在补证后顺利回到队列。",
        "设计一条反例来演练撤回。只有恢复系统状态而没有同步通知受影响的人，恢复过程仍未完成。让执行者实际走一遍改回、复核和通知，检查每一步留下的凭据。若操作只能由少数人完成，则把可联系的人和等待时间写进试点计划。"
      ]
    },
    {
      title: "核算异常与维护成本",
      paragraphs: [
        "建立一张按角色分列的用时表，分别填记录输入、确认结果、纠正错误和处理申诉的时间。先比较常规样本，再单看例外。若整体变快却让少数角色持续加班，就要重审流程安排和覆盖范围，不能按总平均时间做扩张决策。",
        "列出持续维护的项目，包含规则更改、权限审查和旧记录处理。选取使用量低、中、高三个情形推算负担，写清每个情形的已知条件与假设。只有当主要收益在至少两个情形里仍能抵消已知的维护负担，才有理由扩大试点的覆盖面。",
        "单独核对重做造成的成本，因为重做不会均匀分布在所有任务上。把引发大额修正的条件逐条写下来，回看是否在执行前就能认出。能够事先识别的，优先加入分流规则；只能事后识别的，把复查的责任和可接受等待一并列入排期。"
      ]
    },
    {
      title: "按证据扩大试点范围",
      paragraphs: [
        "写下扩大、暂停和回退三个决定分别依赖什么信号。扩大要求真实结果和复核记录对得上，暂停可以由一类异常集中出现触发，回退需要有可立即恢复的旧入口。确定观察周期和负责确认的人后，按一个小组、一类任务的顺序调整，不同时放开多个无法比较的条件。",
        "每次调整只变一个可以归因的条件，例如增加使用组或开放一个动作。复盘时同时看通过的请求和主动退出的请求，后者可能揭示流程没有覆盖的真实需求。只有当退出理由能被解释且剩余问题有对应处理办法，试点结论才适用于相似的工作场景。",
        "试点结束时附上失败样本和未验证的问题。留下原材料和记录规则，下一轮同事就能复用这套检查，而不必把一次评审意见当作固定结论。若记录不能说明收益来自哪个变化，继续量小一轮比一次性扩大投入更容易查清原因。"
      ]
    }
  ];

  const essayNotes = [
    "刚开始回想时，我总想把一件事从头到尾都摆在眼前。等着等着，先浮上来的却是被我略过去的那一点。原先觉得它只占很小的位置，挪开别的东西后才看清，那一点让我能辨认这一天和别的日子的差别。",
    "我原先以为只要把顺序记清，事情就会变得容易说。等到真正要写，最迟浮上来的反而是当时最确信的那一句。它隔了一段时间再出现，连声音都分辨不清。我把它往后放了放，先把眼前能认得出的东西留下来。",
    "一急着给那时候的自己找个理由，许多动作就被我说得比当时果断。可慢下来再看，原来中间还有一点等待。那点等待没有清楚的意思，只是做完一件小事以后，手还没有马上去做下一件。",
    "当时我也试过把话在心里说完整，再决定要不要开口。等我把句子排好，已经错过最想说的时候。如今再去分辨，我最记得的是话还没有出来的那一刻。那一点停顿留在原地，替我把急着过去的时间拉慢了一些。",
    "有些地方我记得比自己以为的要少。顺序弄不清的时候，我就在原处停一会儿，没把前后几件事拼成一件。中间空着一点也能继续往下写。留下它以后，我才知道前后两段记忆原来有各自的轻重。",
    "事情结束时，我原本想把留在手里的那一点放回去。隔了片刻又多看一眼，才发现此前虽然经过好几次，我从没有在那个位置停得这么久。它没有比昨天更显眼，我只是恰好没有急着去做别的事。",
    "有一刻我想再往前找一点，看看这份心情最早是从哪里来的。记起来的几处都很零碎，放在一起也不像一条路。我把它们分开，各自拣一个能说清楚的地方。回到眼前时，那一点说不清的感觉还在，已经没有先前那么逼近。",
    "过了好一会儿，我才分得出两种不同的心情。一种跟着眼前的事情来的，另一种在很早以前就有了。它们原来靠得太近，我一着急就把它们说成同一件事。此刻把这两样都放在面前，我愿意先听那点熟悉的安静。",
    "我替当时的自己想过一个更稳妥的做法，又发现那样会漏掉整个片刻的犹豫。我还想让那一点犹豫待在这里。它让我想起一个人能在多少相近的日子里照常过下去，偶尔也可以在寻常的地方多耽搁一小会儿。",
    "写到这里我重新读了一遍开头。这一遍停顿的位置变了，原先顺手带过的字变得慢了些。我没有再给它添一段解释。那些明白一点的地方就留在那儿，那些暂时只记得形状的地方，也先留在那儿。",
    "我一度以为只要把这件事变成一个完整故事，心里的皱褶就会平下去。真的写到那儿时，我还是想把其中的小小的不协调留住。因为它一直存在，我也许正是靠着这样一点不平，才记得自己走过这里。",
    "有些事过去许久还在手边，近得可以想象伸手的距离。我如今更多记得那一刻该把手停在哪里。再晚一点，等思绪慢慢落下来，先前打算说的话就轻了一些。我还是想把这段留着，给那个晚上留出原来的长度。"
  ];

  const expansionCues = [
    "先后顺序", "一次停顿", "迟到的理解", "离开和回来", "没有说完的话", "原处的变化",
    "旁人的位置", "记得住的细节", "重看时的差异", "重复的动作", "等待的长度", "后来补上的理解"
  ];
  const testCases = ["需求不完整的请求", "多人接力的任务", "能撤销的操作", "高峰时段的常规任务", "很少出现的例外", "临时变更后的流程"];
  const testSignals = ["等待时间", "复核用时", "修正次数", "结果是否可追查", "退回的原因", "成功交接的比例"];
  const essayExpansions = [
    "我在回想时会先去找其中最明白的一刻。其余的先原样搁着，等到这一刻安静了，才知道它牵着哪个日子。那天还剩一些我没有留意的时间。我现在想保留的，是自己终于肯停下来辨认它的这点耐心。",
    "我曾把附近的几段记忆并在一起，以为只要说得流畅，就能恢复原先的样子。轻轻把它们分开后，每一段才有自己的距离。留在近处的并不一定最重要，却往往最能让我重新找到在场的感觉。",
    "想到这里，我不急着把它解释给谁听。我只想确认自己对那一刻到底还记得多少。还有一点轮廓就沿着轮廓写，知道的写清楚，剩下那一点含混也让它留着。这样再读的时候，我还能认出心情原来的起伏。"
  ];

  function extraParagraph(state, index) {
    const detail = state.details[index % Math.max(1, state.details.length)];
    if (state.essay) {
      const cue = expansionCues[index % expansionCues.length];
      const anchor = detail ? "想到「" + clip(detail, 27) + "」，" : "";
      return anchor + "我又想理一理" + cue + "。"
        + essayExpansions[Math.floor(index / expansionCues.length + index) % essayExpansions.length];
    }
    const testCase = testCases[index % testCases.length];
    const signal = testSignals[Math.floor(index / testCases.length + index) % testSignals.length];
    const anchor = detail ? "回到素材里的「" + clip(detail, 34) + "」，" : "";
    return anchor + "可以拿" + testCase + "做一次对照，单独记录" + signal
      + "。两组使用相同的输入和完成标准，分别记下自动处理到哪一步、何时需要人工介入。发现差异后先复查触发条件，再核对是否有未计入的等待和修正。只有差异能在同条件下重现，才把它作为下一轮调整的依据。";
  }

  function fitBody(open, groups, close, state, min, max) {
    // 宽区间按下限附近成稿，避免超长上限迫使引擎反复追加同类段落。
    const target = min + Math.min(Math.floor((max - min) / 2), 1000);
    const selected = groups.map((group) => group.slice(0, Math.min(group.length, 2)));
    let result = [open, ...selected.flat(), close].filter(Boolean).join("\n\n");
    let words = countWords(result);
    const extras = [];
    for (let level = 2; words < target && groups.some((group) => group[level]); level += 1) {
      for (let index = 0; index < groups.length && words < target; index += 1) {
        const paragraph = groups[index][level];
        if (!paragraph) continue;
        selected[index].push(paragraph);
        words += countWords(paragraph);
      }
    }
    for (let index = 0; words < target; index += 1) {
      const paragraph = extraParagraph(state, index);
      extras.push(paragraph);
      words += countWords(paragraph);
    }
    const insertAt = state.essay ? selected.length - 1 : 0;
    selected[insertAt].push(...extras);
    result = [open, ...selected.flat(), close].filter(Boolean).join("\n\n");
    if (words <= max) return result;
    const parts = result.split("\n\n");
    // 优先删去完整的补充段，保留开头、结尾和编号小节。
    for (let index = parts.length - 2; index > 0 && words > max; index -= 1) {
      if (parts[index].startsWith("##") || parts[index - 1].startsWith("##")) continue;
      const size = countWords(parts[index]);
      if (words - size < min) continue;
      parts.splice(index, 1);
      words -= size;
    }
    if (words <= max) return parts.join("\n\n");
    // 极短的自定义区间下，按字数保留能够容纳的文本并补上句末标点。
    let used = 0;
    const chars = [];
    for (const char of Array.from(parts.join("\n\n"))) {
      if (/[\p{L}\p{N}]/u.test(char) && ++used > max) break;
      chars.push(char);
    }
    return chars.join("").replace(/[\s，、；：,;:#]+$/, "").replace(/([^。！？.!?])$/, "$1。");
  }

  function offlineArticle(input) {
    const essay = input.trackId === "essay";
    const topic = clip(text(input.topic) || (essay ? "寻常的片刻" : "一项待核对的 AI 变化"), 42);
    const preferences = text(input.customStyle) + " " + text(input.requirements);
    const details = facts(input);
    const angle = EWB.Prompts.normalizeAngle(input.angle);
    const quotedDetail = /[「“]([^」”…]+)/u;
    const highlighted = preferences.match(quotedDetail)?.[1] || angle.hook.match(quotedDetail)?.[1];
    if (highlighted) {
      const index = details.findIndex((line) => line.includes(highlighted));
      if (index > 0) details.unshift(details.splice(index, 1)[0]);
    }
    const detail = details[0] ? clip(details[0], 94) : "";
    const min = Math.max(1, Math.trunc(Number(input.minWords) || (essay ? 500 : 2000)));
    const max = Math.max(min, Math.trunc(Number(input.maxWords) || min));
    if (!Number.isSafeInteger(min) || min > 200000) throw new Error("本地引擎无法一次生成二十万字以上的正文，请分篇写作。");
    let open;
    let close;
    let groups;
    if (essay) {
      const last = details.length > 1 ? clip(details[details.length - 1], 72) : detail;
      open = detail ? detail + "。等心里安静下来，我先想起的是这个片刻。" : "写下「" + topic + "」的时候，我在这几个字后面停了一阵。";
      close = last ? "我又想起「" + last + "」。那一刻还在原来的地方。" : "写到这里，我把手从纸上抬开。字迹留在还没有翻过去的那一页。";
      const offset = input.styleId === "memory" || /时间|过去/.test(angle.angle_title) || /回忆|记忆/.test(preferences) ? 4
        : input.styleId === "relationships" || /物件|关系|两种/.test(angle.angle_title) || /关系|对照/.test(preferences) ? 7
          : input.styleId === "season" || /时令|季节|感官/.test(preferences) ? 2 : 0;
      const ordered = essayNotes.slice(offset).concat(essayNotes.slice(0, offset));
      const middle = details.slice(1, 5).map((line) => clip(line, 105) + "。回想时，这一处比我预料的更清楚。");
      groups = [
        [ordered[0], middle[0] || ordered[1], ordered[2], ordered[3], ordered[4]],
        [ordered[5], middle[1] || ordered[6], ordered[7], ordered[8], ordered[9]],
        [middle[2] || ordered[10], ordered[11], ...middle.slice(3)]
      ];
    } else {
      const date = validEventDate(input.eventDate);
      const qualification = /虚构|模拟案例|练习案例/.test(text(input.material)) ? "以下讨论基于虚构的练习材料。" : "";
      const dateLine = date ? "材料标注的事件日期是 " + date + "。" : "材料未提供可核实的事件日期。";
      const context = topicContext(input);
      const firstObservation = {
        pricing: "用量提示放在哪里，影响的是用户何时做决定。每轮对话前显示预算，会让一部分人缩短输入并把昂贵任务留到更紧急时使用。只在账单生成后解释开支，则需要核对续费、咨询与申诉有没有随之变化。把即时使用和下个计费周期的选择分开观察，才看得出两种界面的真实代价。",
        interaction: "拟人形象或直播入口能先降低开口的门槛。把打开、首次互动和第二次主动回来分开记录，再比较用户是为了角色、玩法还是工具本身回来。一次热闹可以说明入口吸引了注意力。判断能否变成常用产品，还需要观察新鲜感退去后的行为。",
        workflow: "个人用助手整理笔记时，可以当场挑掉不满意的内容。工具跨到多人工作流并执行动作后，错误会把返工交给下游。要核对的是谁能看见当时的输入、谁有权撤销，以及正在发生的交接能否停下来等人确认。整体通过率无法替这几个问题提供答案。"
      }[context];
      open = qualification + dateLine + (detail ? "素材给出的切口是「" + detail + "」。" : "讨论从「" + topic + "」提出的问题开始。")
        + "先看改变落在哪一步、结果由谁确认，再判断受影响的是执行成本、等待时间还是责任边界。";
      close = "能否继续扩大「" + topic + "」涉及的做法，取决于异常样本里的复核与恢复是否能按原定规则完成。一旦材料显示现有投入只是把等待转移给下一步，就该优先解决新的等待位置。";
      const offset = input.styleId === "business-analysis" || /买单|获利|成本|工作/.test(angle.angle_title) || /商业|收入|成本/.test(preferences) ? 4
        : input.styleId === "field-guide" || /证据|试点/.test(angle.angle_title) || /证据|复盘|验证/.test(preferences) ? 7
          : input.styleId === "contrarian-review" || /看起来|犹豫/.test(angle.angle_title) ? 3 : 0;
      const ordered = aiInvestigation.slice(offset).concat(aiInvestigation.slice(0, offset));
      const additionalFacts = details.slice(1, 8).map((line) => "材料还给出「" + clip(line, 94)
        + "」。评估这条信息时应区分材料已经确认的事实和需要另找样本核对的判断，记录它影响了哪个角色及哪一步处理。");
      groups = [[...(firstObservation ? [firstObservation] : []), ordered[0], ...additionalFacts, ...ordered.slice(1)]];
      aiSteps.forEach((step, index) => groups.push(["## 0" + (index + 1) + " " + step.title, ...step.paragraphs]));
    }
    const state = { essay, details };
    const article = { title: topic, body: fitBody(open, groups, close, state, min, max) };
    if (!essay) article.eventDate = input.eventDate;
    return article;
  }

  function offlineRefine(input) {
    const source = text(input.paragraph);
    const instruction = text(input.instruction);
    let paragraph = source.replace(/众所周知[，,]?|不难发现[，,]?|值得一提的是[，,]?|从某种意义上来说[，,]?|我们可以看到[，,]?/g, "");
    if (/口语|自然|易懂|通俗/.test(instruction)) {
      paragraph = paragraph.replace(/与此同时/g, "同时").replace(/进而/g, "接着").replace(/针对/g, "对")
        .replace(/进行(处理|核对|复查|检验)/g, "$1").replace(/应当|需要予以/g, "要").replace(/其/g, (match, index, value) => /[余次他中]/.test(value[index + 1] || "") ? match : "它的");
    } else if (/砍|精简|缩|简洁|删|短/.test(instruction)) {
      const parts = paragraph.match(/[^。！？!?]+[。！？!?]?/g) || [paragraph];
      const distinct = [...new Set(parts.map((part) => part.trim()))];
      const meaningful = distinct.filter((part) => !/^(?:这(?:一点|件事)很重要|情况大致如此|事情差不多就是这样|对此还需要进一步观察)[。！？!?]?$/u.test(part));
      paragraph = (meaningful.length ? meaningful : distinct).join("").replace(/可以说[，,]?|实际上[，,]?|一般而言[，,]?|在这个过程中[，,]?/g, "");
    } else if (/比喻|画面|意象/.test(instruction)) {
      let image;
      if (input.trackId === "essay") {
        image = /雨|水|湿|雾/.test(paragraph) ? "玻璃上还没散去的一点水汽"
          : /时间|记|去年|当时/.test(paragraph) ? "纸上那道一摸就能认出的旧折痕" : "落在掌心的一小块窗光";
      } else {
        image = /成本|定价|计费|额度/.test(paragraph) ? "把账单从月底挪到每次操作的确认页"
          : /执行|权限|复核|撤回/.test(paragraph) ? "流程图里一条需要事先标出回程的单向箭头" : "仪表盘上只照见局部的一格刻度";
      }
      paragraph = paragraph.replace(/(?:就像|像是|好比|仿佛|犹如)([^，、,；;。！？!?]{2,24})(?=[，、,；;。！？!?]|$)/u,
        (match, original) => /\d|因为|所以|导致|只有|才会/.test(original) ? match : "像" + image);
    } else if (/拔高|升华|深化|深一点|延展/.test(instruction)) {
      paragraph += input.trackId === "essay"
        ? "隔了这么久，我才留意到自己停顿的地方。那一点迟疑还在，替我记着当时舍不得说完的半句话。"
        : "这件事留下的判断标准是，谁能在结果偏离时看到原因，并在损失扩大前收回决定。";
    } else {
      const sentences = paragraph.match(/[^。！？!?]+[。！？!?]?/g) || [paragraph];
      const keep = instruction.match(/[「“「](.*?)[」”」]/u)?.[1];
      const preferred = keep ? sentences.find((sentence) => sentence.includes(keep)) : null;
      if (preferred && sentences[0] !== preferred) paragraph = preferred + sentences.filter((sentence) => sentence !== preferred).join("");
      else paragraph = paragraph.replace(/[；;]/g, "。").replace(/因此[，,]?/g, "所以，").replace(/对于(.+?)而言[，,]?/g, "对$1来说，");
    }
    const cleaned = paragraph.trim();
    return { paragraph: cleaned || source };
  }

  function buildRequest(kind, input) {
    const Prompts = EWB.Prompts;
    if (kind === "angles") return { ...Prompts.buildAnglePrompt(input), maxTokens: 4096 };
    if (kind === "refine") return { ...Prompts.buildRefinePrompt(input), maxTokens: 4096 };
    return {
      system: Prompts.buildSystemPrompt(input.trackId, input.styleId, input.includeImages),
      prompt: Prompts.buildDraftPrompt(input),
      maxTokens: Models.getMaxTokens(input.maxWords)
    };
  }

  async function generate(kind, input, options = {}) {
    if (!["angles", "article", "refine"].includes(kind)) throw new Error("未知的生成任务。");
    abortIfNeeded(options.signal);
    const route = resolveRoute({ ...options, trackId: input.trackId });
    if (route.provider !== "offline") {
      try {
        const spec = buildRequest(kind, input);
        const raw = await request(route, spec.system, spec.prompt, spec.maxTokens, options, true);
        return { data: normalizeResult(kind, parseObject(raw), input), model: route.label, offline: false };
      } catch (error) {
        abortIfNeeded(options.signal);
        options.onFallback?.(error.message);
      }
    }
    abortIfNeeded(options.signal);
    const data = kind === "angles" ? offlineAngles(input) : kind === "refine" ? offlineRefine(input) : offlineArticle(input);
    return { data: normalizeResult(kind, data, input), model: offlineLabel, offline: true };
  }

  EWB.ApiRouter = { loadConfig, saveConfig, resolveRoute, testConnection, generate, countWords, findIllustrations, normalizeStockPhoto };
}());
