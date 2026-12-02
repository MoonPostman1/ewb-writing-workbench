(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const { Models, Prompts, ApiRouter: Router, WeChatFormat: Format } = EWB;
  const storageKey = "ewb.v5.workbench";
  const tracks = ["ai", "essay"];
  const providers = ["gemini", "deepseek", "custom"];
  const $ = (id) => document.getElementById(id);
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const str = (value) => typeof value === "string" ? value : "";
  const object = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const clamp = (value, fallback = 50) => Number.isFinite(Number(value)) && value !== null && value !== ""
    ? Math.max(0, Math.min(100, Number(value))) : fallback;
  const dateLabel = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" });
  const clockLabel = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const historyDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" });

  const jobs = new Map();
  const imageJobs = new Map();
  const trackNotices = new Map();
  let state;
  let ui;
  let mode = "entry";
  let scenery = false;
  let selection = null;
  let historyFilter = "all";
  let toastTimer;
  let saveTimer;
  let storageAlerted = false;
  let deferredNotice = "";
  let initialized = false;

  function create(tag, properties = {}, children = []) {
    const node = document.createElement(tag);
    Object.assign(node, properties);
    node.append(...children);
    return node;
  }

  function button(label, id, primary = false) {
    return create("button", { id: id || "", type: "button", className: "button " + (primary ? "button-primary" : "button-subtle"), textContent: label });
  }

  function field(label, input) {
    return create("label", { className: "field" }, [create("span", { textContent: label }), input]);
  }

  function elementWithText(tag, value, className) {
    return create(tag, { textContent: value, className: className || "" });
  }

  function defaultWorkspace(trackId) {
    const range = Models.lengths[trackId].find((item) => item.id === Models.defaultLengths[trackId]);
    return {
      topic: "", material: "", eventDate: "", requirements: "",
      styleId: Prompts.getTrack(trackId).defaultStyle, customStyle: "",
      lengthId: range.id, minWords: String(range.minWords), maxWords: String(range.maxWords),
      modelOverride: "", includeImages: false, angles: [], angleIndex: null,
      article: null, cover: { id: "", x: 50, y: 50 },
      photos: Array.from({ length: 4 }, () => ({ id: "", caption: null })), undo: null
    };
  }

  function normalizeWorkspace(trackId, value) {
    const saved = object(value);
    const base = defaultWorkspace(trackId);
    for (const key of ["topic", "material", "eventDate", "requirements", "customStyle", "modelOverride"]) {
      base[key] = str(saved[key]);
    }
    if (base.modelOverride.startsWith("deepseek/")) {
      base.modelOverride = "deepseek/" + Models.migrateDeepSeekModelId(base.modelOverride.slice("deepseek/".length));
    }
    if (saved.styleId === "custom" || Prompts.getTrack(trackId).styles.some((style) => style.id === saved.styleId)) base.styleId = saved.styleId;
    if (Models.lengths[trackId].some((range) => range.id === saved.lengthId)) base.lengthId = saved.lengthId;
    if (typeof saved.minWords === "string" || typeof saved.minWords === "number") base.minWords = String(saved.minWords);
    if (typeof saved.maxWords === "string" || typeof saved.maxWords === "number") base.maxWords = String(saved.maxWords);
    base.includeImages = trackId === "ai" && saved.includeImages === true;
    base.angles = (Array.isArray(saved.angles) ? saved.angles : []).slice(0, 3)
      .map(Prompts.normalizeAngle)
      .filter((item) => item.angle_title && item.hook);
    if (Number.isInteger(saved.angleIndex) && base.angles[saved.angleIndex]) base.angleIndex = saved.angleIndex;
    if (str(saved.article?.body)) base.article = { ...saved.article, title: str(saved.article.title) || base.topic || "未命名" };
    const cover = object(saved.cover);
    base.cover = { id: str(cover.id), x: clamp(cover.x), y: clamp(cover.y) };
    if (Array.isArray(saved.photos)) {
      base.photos = base.photos.map((photo, index) => {
        const item = saved.photos[index];
        const id = str(item?.id);
        const caption = typeof item?.caption === "string" && (id || item.caption) ? item.caption : null;
        return { id, caption, stock: Router.normalizeStockPhoto(item?.stock) };
      });
    }
    if (base.article && str(saved.undo?.body)) base.undo = { body: saved.undo.body };
    return base;
  }

  function loadState() {
    let saved = {};
    try { saved = object(JSON.parse(window.localStorage.getItem(storageKey))); } catch (error) { /* 使用默认工作区。 */ }
    const themes = Array.from($("entry-theme").options, (option) => option.value);
    const track = tracks.includes(saved.track) ? saved.track : "ai";
    const images = Object.create(null);
    Object.entries(object(saved.images)).forEach(([id, data]) => {
      if (Format.isImageData(data)) images[id] = data;
    });
    const history = (Array.isArray(saved.history) ? saved.history : [])
      .filter((record) => record && tracks.includes(record.trackId) && str(record.workspace?.article?.body));
    const workspaces = Object.fromEntries(tracks.map((trackId) => {
      const workspace = normalizeWorkspace(trackId, saved.workspaces?.[trackId]);
      if (workspace.article) {
        const { article, cover, photos, undo } = workspace;
        const previous = article.time && history.find((record) => record.trackId === trackId && record.time === article.time);
        if (previous) {
          Object.assign(previous.workspace, { article, cover, photos, undo });
        } else {
          article.time ||= new Date().toISOString();
          history.unshift({ id: identifier(), trackId, time: article.time, workspace: clone(workspace) });
        }
        const defaults = defaultWorkspace(trackId);
        Object.assign(workspace, { article: null, cover: defaults.cover, photos: defaults.photos, undo: null });
      }
      Object.assign(workspace, { topic: "", eventDate: "", angles: [], angleIndex: null });
      return [trackId, workspace];
    }));
    return {
      track,
      theme: themes.includes(saved.theme) ? saved.theme : themes[0],
      motion: typeof saved.motion === "boolean" ? saved.motion : !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      workspaces,
      history,
      images
    };
  }

  function current() {
    return state.workspaces[state.track];
  }

  function toast(message) {
    const region = $("toast-region");
    region.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { region.textContent = ""; }, 4400);
  }

  function saveError() {
    if (storageAlerted) return;
    storageAlerted = true;
    toast("浏览器未能保存本地数据，本次改动仍保留在当前会话。");
  }

  function persist() {
    clearTimeout(saveTimer);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
      storageAlerted = false;
    } catch (error) {
      saveError();
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 240);
  }

  function collectImages() {
    const active = new Set();
    [...Object.values(state.workspaces), ...state.history.map((record) => record.workspace)].forEach((workspace) => {
      if (workspace.cover?.id) active.add(workspace.cover.id);
      (workspace.photos || []).forEach((photo) => { if (photo?.id) active.add(photo.id); });
    });
    Object.keys(state.images).forEach((id) => { if (!active.has(id)) delete state.images[id]; });
  }

  function identifier() {
    return window.crypto?.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }

  function showDialog(dialog) {
    if (dialog.open) return;
    dialog.showModal();
  }

  function setOptions(select, items, value) {
    select.replaceChildren(...items.map(([id, label]) => create("option", { value: id, textContent: label })));
    select.value = items.some(([id]) => id === value) ? value : items[0][0];
  }

  function modelOptions(defaultLabel) {
    const config = Router.loadConfig();
    const items = [["", defaultLabel]];
    ["gemini", "deepseek"].forEach((provider) => {
      const label = Models.providers[provider].label;
      items.push([provider, label + " · 使用 API 配置"]);
      Models.providers[provider].models.forEach((model) => {
        if (model.id === Models.customModelId && !config.gemini.customModel) return;
        items.push([provider + "/" + model.id, model.label.startsWith(label) ? model.label : label + " · " + model.label]);
      });
    });
    items.push(["custom", config.custom.displayName], ["offline", "本地离线引擎"]);
    return items;
  }

  function makeFallbackDialog() {
    const title = create("h2", { id: "offline-notice-title", textContent: "已切换到离线引擎" });
    const message = create("p", { id: "offline-notice-message", className: "status-text" });
    const close = button("知道了");
    const dialog = create("dialog", { id: "offline-notice", className: "modal" }, [
      create("div", { className: "modal-frame" }, [
        create("header", { className: "modal-header" }, [title]),
        create("div", { className: "modal-body" }, [message]),
        create("footer", { className: "modal-footer" }, [close])
      ])
    ]);
    dialog.setAttribute("aria-labelledby", title.id);
    close.autofocus = true;
    close.addEventListener("click", () => dialog.close());
    document.body.append(dialog);
    return { dialog, message };
  }

  function fallbackNotice(message) {
    if (document.querySelector("dialog[open]:not(#offline-notice)")) {
      deferredNotice = message;
      return;
    }
    ui.fallback.message.textContent = message + " 已使用本地素材和内置写作规则继续处理。";
    showDialog(ui.fallback.dialog);
  }

  function mountUI() {
    const model = create("select", { id: "writing-model" });
    const requirements = create("textarea", { id: "writing-requirements", rows: 3, placeholder: "例如保留某个细节、优先解释某个机制" });
    const customStyle = create("textarea", { id: "custom-style", rows: 2, placeholder: "描述语气、擅长的句式或视角" });
    const styleField = field("自定义风格要求", customStyle);
    $("style-options").after(styleField);

    const angleButton = button("先拆 3 个角度", "generate-angles");
    const actions = $("generate-article").parentElement;
    $("auto-illustrate").closest("label").before(field("写前模型", model), field("补充要求或感悟", requirements));
    actions.insertBefore(angleButton, $("generate-article"));
    $("generate-article").textContent = "一步直出成稿";

    const wordBadge = create("output", { id: "article-word-badge", className: "button status-text", textContent: "0 字" });
    wordBadge.setAttribute("aria-live", "polite");
    $("preview-title").after(wordBadge);
    const copyHtml = button("复制纯内联 HTML 源码", "copy-wechat-html");
    copyHtml.classList.add("track-ai");
    const exportMarkdown = button("导出 Markdown", "export-markdown");
    exportMarkdown.classList.add("track-essay");
    const clear = button("清空当前画布", "clear-current-canvas");
    const undo = button("撤销上一步修改", "undo-refinement");
    $("copy-article").textContent = "复制纯文本";
    $("copy-wechat").textContent = "一键复制到公众号";
    $("copy-article").parentElement.append(copyHtml, exportMarkdown, undo, clear);

    const wechat = create("section", { id: "wechat-article-content" });
    const photoTools = create("section", { id: "wechat-photo-tools" });
    photoTools.style.cssText = "display:grid;gap:8px;margin-top:16px;";
    $("wechat-preview").replaceChildren(wechat, photoTools);
    const cover = create("section", { id: "cover-metadata", className: "track-ai" });
    cover.style.cssText = "display:grid;gap:10px;padding:0 16px 16px;";
    $("article-metadata").append(cover);

    const refineModel = create("select", { id: "refine-model" });
    refineModel.setAttribute("aria-label", "临时切换精修模型");
    refineModel.style.cssText = "min-width:0;max-width:100%;min-height:36px;border-radius:8px;";
    const presets = create("div", { className: "form-actions" });
    presets.style.flexBasis = "100%";
    ["再拔高一点", "更口语", "砍掉废话", "换个比喻"].forEach((phrase) => {
      const preset = button(phrase);
      preset.addEventListener("click", () => {
        $("refine-instruction").value = phrase;
        runRefinement();
      });
      presets.append(preset);
    });
    const refineUndo = button("撤销上一步修改");
    $("refine-toolbar").prepend(presets);
    $("refine-toolbar").append(refineModel, refineUndo);
    $("refine-instruction").placeholder = "自定义精修指令";

    const smart = create("input", { id: "api-smart-routing", type: "checkbox" });
    const search = create("input", { id: "api-google-search", type: "checkbox" });
    for (const input of [smart, search]) input.style.cssText = "width:auto;min-height:0;";
    const test = button("测试连接", "test-api-connection");
    $("api-status").before(field("智能按轨道分流（AI 用 Gemini，随笔用 DeepSeek）", smart), field("AI 轨 Gemini 启用 Google 搜索", search));
    $("api-dialog").querySelector(".modal-footer").prepend(test);

    const historySelect = create("select", { id: "history-filter" });
    setOptions(historySelect, [["all", "全部"], ["ai", "AI 时事"], ["essay", "温馨随笔"]], "all");
    $("history-empty").before(field("按轨道筛选", historySelect));

    return {
      model, requirements, customStyle, styleField, angleButton,
      wordBadge, copyHtml, exportMarkdown, clear, undo, wechat, photoTools, cover, refineModel, refineUndo,
      smart, search, test, historySelect, fallback: makeFallbackDialog()
    };
  }

  function updateClock() {
    const now = new Date();
    $("entry-clock").textContent = clockLabel.format(now);
    $("entry-clock").dateTime = now.toISOString();
    $("entry-date").textContent = dateLabel.format(now);
    $("entry-date").dateTime = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  }

  function sceneState() {
    return { mode, track: state.track, theme: state.theme, motion: state.motion, scenery };
  }

  function applyScene() {
    document.body.classList.toggle("mode-entry", mode === "entry");
    document.body.classList.toggle("mode-workbench", mode === "workbench");
    document.body.classList.toggle("is-scenery", scenery);
    document.body.dataset.track = state.track;
    document.body.dataset.theme = state.theme;
    $("entry-theme").value = state.theme;
    document.querySelectorAll("[data-theme-id]").forEach((control) => {
      control.setAttribute("aria-pressed", String(control.dataset.themeId === state.theme));
    });
    ["entry", "workbench"].forEach((view) => {
      $(view + "-motion").setAttribute("aria-pressed", String(state.motion));
      $(view + "-scenery").setAttribute("aria-pressed", String(scenery));
    });
    window.dispatchEvent(new CustomEvent("ewb:scene-change", { detail: sceneState() }));
  }

  function selectTrack(trackId, enter = false) {
    if (!tracks.includes(trackId)) return;
    state.track = trackId;
    if (enter) mode = "workbench";
    scenery = false;
    closeRefinement();
    applyScene();
    renderWorkspace();
    persist();
    if (mode === "workbench" && trackNotices.has(trackId)) {
      const message = trackNotices.get(trackId);
      trackNotices.delete(trackId);
      fallbackNotice(message);
    }
  }

  function rangeFor(workspace, trackId) {
    const range = Models.lengths[trackId].find((item) => item.id === workspace.lengthId);
    if (range?.id !== "custom") return range || Models.lengths[trackId][0];
    const minWords = Number(workspace.minWords);
    const maxWords = Number(workspace.maxWords);
    if (!Number.isSafeInteger(minWords) || !Number.isSafeInteger(maxWords) || minWords < 1 || maxWords < minWords) return null;
    return { minWords, maxWords };
  }

  function choices(container, items, value, onChange) {
    container.replaceChildren(...items.map(({ id, label }) => {
      const control = button(label);
      control.setAttribute("aria-pressed", String(value === id));
      control.addEventListener("click", () => onChange(id));
      return control;
    }));
  }

  function renderWorkspace() {
    const workspace = current();
    document.querySelectorAll("[data-write-track]").forEach((control) => {
      control.setAttribute("aria-pressed", String(control.dataset.writeTrack === state.track));
    });
    $("writing-topic").value = workspace.topic;
    $("writing-material").value = workspace.material;
    $("event-date").value = workspace.eventDate;
    ui.requirements.value = workspace.requirements;
    ui.customStyle.value = workspace.customStyle;
    $("custom-min-words").value = workspace.minWords;
    $("custom-max-words").value = workspace.maxWords;
    $("auto-illustrate").checked = workspace.includeImages;
    $("auto-illustrate-hint").hidden = !workspace.includeImages;
    const autoModel = Router.resolveRoute({ trackId: state.track });
    setOptions(ui.model, modelOptions("跟随 API 配置 · " + autoModel.label), workspace.modelOverride);
    renderWritingChoices();
    renderAngles();
    renderOutput();
    renderCover();
    updateBusy();
  }

  function renderWritingChoices() {
    const workspace = current();
    const lengths = Models.lengths[state.track];
    choices($("length-options"), lengths, workspace.lengthId, (id) => {
      workspace.lengthId = id;
      renderWritingChoices();
      renderWordBadge();
      updateBusy();
      scheduleSave();
    });
    $("custom-length-fields").hidden = workspace.lengthId !== "custom";
    const styles = [...Prompts.getTrack(state.track).styles, { id: "custom", label: "自定义" }];
    choices($("style-options"), styles, workspace.styleId, (id) => {
      workspace.styleId = id;
      renderWritingChoices();
      updateBusy();
      scheduleSave();
      if (id === "custom") ui.customStyle.focus();
    });
    ui.styleField.hidden = workspace.styleId !== "custom";
  }

  function angleDetails(angle) {
    const details = [elementWithText("span", "开头切口 · " + angle.hook, "status-text")];
    if (angle.elevation) details.push(elementWithText("span", "落点 · " + angle.elevation, "status-text"));
    return details;
  }

  function renderAngles() {
    const workspace = current();
    const selected = workspace.angles[workspace.angleIndex];
    const choosing = workspace.angles.length > 0 && !selected;
    $("canvas-angles").hidden = !workspace.angles.length;
    $("angle-list-view").hidden = !choosing;
    $("angle-selection-view").hidden = !selected;
    $("ai-output").hidden = choosing;
    $("essay-output").hidden = choosing;
    const dropdown = $("angle-selection");
    if (selected) {
      setOptions(dropdown, workspace.angles.map((angle, index) => [String(index), angle.angle_title]), String(workspace.angleIndex));
      $("selected-angle-detail").replaceChildren(...angleDetails(selected));
    } else {
      dropdown.replaceChildren();
      $("selected-angle-detail").replaceChildren();
    }
    $("writing-angles").replaceChildren(...(choosing ? workspace.angles.map((angle, index) => {
      const card = button("");
      card.classList.add("angle-card");
      card.append(elementWithText("strong", angle.angle_title), ...angleDetails(angle));
      card.addEventListener("click", () => {
        workspace.angleIndex = index;
        renderAngles();
        updateBusy();
        scheduleSave();
        dropdown.focus();
      });
      return card;
    }) : []));
  }

  function updateBusy() {
    const workspace = current();
    const job = jobs.get(state.track);
    const busy = Boolean(job);
    $("writing-form").querySelectorAll("input,textarea,select,button").forEach((control) => { control.disabled = busy; });
    $("custom-min-words").disabled = busy || workspace.lengthId !== "custom";
    $("custom-max-words").disabled = busy || workspace.lengthId !== "custom";
    $("generate-from-angle").disabled = busy || workspace.angleIndex === null;
    $("angle-selection").disabled = busy;
    $("writing-angles").querySelectorAll("button").forEach((control) => { control.disabled = busy; });
    const stop = $("stop-generation");
    stop.hidden = !busy;
    stop.disabled = false;
    $("apply-refinement").disabled = busy;
    ui.refineModel.disabled = busy;
    $("refine-toolbar").querySelectorAll(".form-actions button").forEach((control) => { control.disabled = busy; });
    $("generation-status").textContent = job?.label || "";
    ui.undo.disabled = busy || !workspace.undo;
    ui.refineUndo.disabled = ui.undo.disabled;
  }

  function renderWordBadge() {
    const workspace = current();
    const count = Router.countWords(Format.plainText(workspace.article));
    const range = rangeFor(workspace, state.track);
    ui.wordBadge.textContent = count + " 字 / " + (range ? range.minWords + "–" + range.maxWords + " 字" : "待填写目标");
    $("meta-word-count").textContent = workspace.article ? count + " 字" : "—";
  }

  function writeList(target, items) {
    const list = create("ul");
    list.style.cssText = "margin:0;padding-inline-start:1.15em;display:grid;gap:4px;";
    list.append(...items.map((item) => elementWithText("li", item)));
    if (items.length) target.replaceChildren(list);
    else target.textContent = "—";
  }

  function metaValues(article, key, primary) {
    const strings = Array.isArray(article?.[key]) ? article[key].filter((item) => typeof item === "string" && item.trim()) : [];
    return [...new Set([str(article?.[primary]), ...strings].filter(Boolean))].slice(0, 3);
  }

  function renderMetadata() {
    const article = current().article;
    if (state.track === "ai") writeList($("meta-title"), metaValues(article, "titles", "title"));
    else $("meta-title").textContent = article?.title || "—";
    $("meta-model").textContent = article?.model || "—";
    $("meta-event-date").textContent = article?.eventDate || "—";
    const plan = imagePlanFor(article);
    $("meta-image-keywords").parentElement.hidden = !plan.length;
    writeList($("meta-image-keywords"), plan.map(({ slot, keyword }) => figureLabel(slot) + " · " + keyword));
    renderWordBadge();
  }

  function imagePlanFor(article) {
    if (article?.includeImages === false) return [];
    if (Array.isArray(article?.imagePlan) && article.imagePlan.length) return article.imagePlan;
    return (Array.isArray(article?.imageKeywords) ? article.imageKeywords : [])
      .map((keyword, index) => ({ slot: index + 1, keyword, caption: "" }));
  }

  function figureLabel(slot) {
    return "图 " + String(slot).padStart(2, "0");
  }

  function photosFor(workspace) {
    if (workspace.article?.includeImages === false) return [];
    const plan = imagePlanFor(workspace.article);
    return workspace.photos.map((photo, index) => ({
      src: state.images[photo.id] || photo.stock?.src,
      stock: photo.stock,
      caption: photo.caption ?? plan.find(({ slot }) => slot === index + 1)?.caption ?? ""
    }));
  }

  function renderOutput() {
    const workspace = current();
    const article = workspace.article;
    const ai = state.track === "ai";
    const empty = (message) => elementWithText("p", message, "preview-placeholder");
    if (ai) {
      const photos = photosFor(workspace);
      if (article) ui.wechat.innerHTML = Format.compile(article, photos, { editing: true, emptySlots: article.includeImages === undefined });
      else ui.wechat.replaceChildren(empty("生成初稿后，在这里预览公众号排版。"));
      const controls = Array.from(ui.wechat.querySelectorAll("[data-image-slot]"),
        (slot) => renderPhotoSlot(slot, Number(slot.dataset.imageSlot), photos[Number(slot.dataset.imageSlot)]));
      if (photos.some((photo) => photo.stock)) {
        const credit = create("a", { href: "https://www.pexels.com/", target: "_blank", rel: "noopener noreferrer", textContent: "配图由 Pexels 提供" });
        controls.unshift(create("p", { className: "pexels-credit" }, [credit]));
      }
      ui.photoTools.replaceChildren(...controls);
      ui.photoTools.hidden = !controls.length;
      $("essay-preview").replaceChildren();
    } else {
      ui.wechat.replaceChildren();
      ui.photoTools.replaceChildren();
      if (article) Format.renderEssay($("essay-preview"), article);
      else $("essay-preview").replaceChildren(empty("生成初稿后，在这里阅读随笔。"));
    }
    $("copy-article").disabled = !article;
    $("copy-wechat").disabled = !article;
    ui.copyHtml.disabled = !article;
    ui.exportMarkdown.disabled = !article;
    $("open-pexels").disabled = !imagePlanFor(article).length;
    $("preview-title").textContent = ai ? "公众号正文预览" : "随笔预览";
    renderMetadata();
  }

  function uploadControl(label, handler, clearHandler) {
    const input = create("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true });
    const trigger = button(label);
    trigger.style.cssText = "border:1px dashed #A3B5CC;color:#31577E;background:#F1F6FC;flex:1 1 170px;";
    const wrap = create("section", { className: "form-actions" }, [input, trigger]);
    trigger.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      if (input.files[0]) handler(input.files[0]);
      input.value = "";
    });
    wrap.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      trigger.style.borderColor = "#1677FF";
    });
    wrap.addEventListener("dragleave", () => { trigger.style.borderColor = "#A3B5CC"; });
    wrap.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation();
      trigger.style.borderColor = "#A3B5CC";
      if (event.dataTransfer.files[0]) handler(event.dataTransfer.files[0]);
    });
    if (clearHandler) {
      const remove = button("移除");
      remove.style.cssText = "color:#31577E;border-color:#A3B5CC;background:#F1F6FC;";
      remove.addEventListener("click", clearHandler);
      wrap.append(remove);
    }
    return wrap;
  }

  function imageToData(file, cover) {
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type) && !/\.(jpe?g|png|webp|gif)$/i.test(file.name)) {
      return Promise.reject(new Error("请使用 JPEG、PNG、WebP 或 GIF 图片。"));
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx || !image.naturalWidth || !image.naturalHeight) throw new Error("无法处理这张图片。");
          const limit = cover ? 144000 : 112000;
          let size = cover ? 1280 : 1050;
          let data;
          do {
            const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            data = canvas.toDataURL("image/jpeg", 0.73);
            size = Math.floor(size * 0.72);
          } while (data.length > limit && size >= 180);
          if (!Format.isImageData(data)) throw new Error("图片转换失败。");
          resolve(data);
        } catch (error) { reject(error); }
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("无法读取这张图片。"));
      };
      image.src = url;
    });
  }

  async function acceptImage(file, index) {
    const trackId = state.track;
    const workspace = current();
    const target = index === null ? workspace.cover : workspace.photos[index];
    const jobId = identifier();
    imageJobs.set(target, jobId);
    try {
      const data = await imageToData(file, index === null);
      if (imageJobs.get(target) !== jobId || state.workspaces[trackId] !== workspace
        || target !== (index === null ? workspace.cover : workspace.photos[index])) return;
      target.id = identifier();
      if (index !== null) target.stock = null;
      state.images[target.id] = data;
      collectImages();
      persist();
      if (state.track === trackId) {
        if (index === null) renderCover();
        else renderOutput();
      }
    } catch (error) {
      if (imageJobs.get(target) === jobId) toast(error.message);
    } finally {
      if (imageJobs.get(target) === jobId) imageJobs.delete(target);
    }
  }

  function removeImage(index) {
    const workspace = current();
    const target = index === null ? workspace.cover : workspace.photos[index];
    imageJobs.delete(target);
    target.id = "";
    if (index !== null) target.stock = null;
    collectImages();
    persist();
    if (index === null) renderCover();
    else renderOutput();
  }

  function renderPhotoSlot(slot, index, view) {
    const workspace = current();
    const photo = workspace.photos[index];
    const planned = imagePlanFor(workspace.article).find((item) => item.slot === index + 1);
    const frame = Format.frames[index];
    const label = figureLabel(index + 1) + " · " + frame.label;
    if (!slot.firstElementChild && view.src) {
      slot.insertAdjacentHTML("beforeend", Format.figureHtml(view, index));
    }
    const controls = uploadControl(label + (view.src ? " · 更换" : " · 选择图片"), (file) => acceptImage(file, index), view.src ? () => removeImage(index) : null);
    const uploadInput = controls.querySelector("input");
    slot.tabIndex = 0;
    slot.setAttribute("role", "button");
    slot.setAttribute("aria-label", label + "，上传或更换配图");
    slot.style.cursor = "pointer";
    if (!slot.firstElementChild) {
      const placeholder = elementWithText("p", label + " · 点击或拖入图片");
      if (planned?.caption) {
        const caption = elementWithText("span", planned.caption);
        caption.style.display = "block";
        placeholder.append(caption);
      }
      placeholder.style.cssText = "margin:10px 0;padding:9px;border:1px dashed #A3B5CC;border-radius:6px;text-align:center;color:#31577E;background:#F1F6FC;";
      slot.append(placeholder);
    }
    slot.addEventListener("click", () => uploadInput.click());
    slot.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      uploadInput.click();
    });
    slot.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    });
    slot.addEventListener("drop", (event) => {
      event.preventDefault();
      if (event.dataTransfer.files[0]) acceptImage(event.dataTransfer.files[0], index);
    });
    controls.style.cssText = "display:flex;gap:6px;";
    if (!view.src) return controls;
    const input = create("input", { type: "text", value: view.caption, placeholder: "填写图注" });
    input.style.cssText = "color:#263249;border-color:#DCE1E8;background:#FFFFFF;";
    input.addEventListener("input", () => {
      photo.caption = input.value;
      const figure = slot.querySelector("section > section > img");
      const caption = slot.querySelector("section > p");
      if (figure) figure.alt = input.value.trim() || label;
      if (caption?.childNodes[1]?.nodeType === Node.TEXT_NODE) caption.childNodes[1].remove();
      if (caption?.firstElementChild && input.value.trim()) caption.firstElementChild.after(document.createTextNode(" " + input.value.trim()));
      scheduleSave();
    });
    const captionField = field(label + " · 图注", input);
    captionField.style.cssText = "flex:1 1 170px;color:#263249;";
    controls.append(captionField);
    return controls;
  }

  function cropPreview(label, ratio, src, focus) {
    const box = create("figure");
    box.style.cssText = "margin:0;min-width:0;";
    const tile = create("div");
    tile.style.cssText = "overflow:hidden;border-radius:6px;border:1px solid #A3B5CC;background:#EAF3FF;aspect-ratio:" + ratio + ";";
    const image = create("img", { alt: label });
    if (src) image.src = src;
    image.hidden = !src;
    image.style.cssText = "display:block;width:100%;height:100%;object-fit:cover;object-position:" + focus.x + "% " + focus.y + "%;";
    tile.append(image);
    box.append(tile, elementWithText("figcaption", label, "status-text"));
    return { box, image };
  }

  function renderCover() {
    ui.cover.replaceChildren();
    ui.cover.hidden = state.track !== "ai" || !current().article || current().article.includeImages === false;
    if (ui.cover.hidden) return;
    const cover = current().cover;
    const src = state.images[cover.id];
    const first = cropPreview("首图 · 2.35:1", "2.35 / 1", src, cover);
    const second = cropPreview("次图 / 分享 · 1:1", "1 / 1", src, cover);
    const grid = create("div", { className: "option-grid" }, [first.box, second.box]);
    grid.style.alignItems = "start";
    const positions = create("div", { className: "option-grid" });
    for (const dimension of ["x", "y"]) {
      const input = create("input", { id: "cover-focus-" + dimension, type: "range", min: "0", max: "100", step: "1", value: String(cover[dimension]), disabled: !src });
      const label = field(dimension.toUpperCase() + " 焦点 · " + cover[dimension] + "%", input);
      input.addEventListener("input", () => {
        cover[dimension] = Number(input.value);
        label.firstElementChild.textContent = dimension.toUpperCase() + " 焦点 · " + input.value + "%";
        [first.image, second.image].forEach((image) => {
          image.style.objectPosition = cover.x + "% " + cover.y + "%";
        });
        scheduleSave();
      });
      positions.append(label);
    }
    ui.cover.append(
      elementWithText("h3", "封面图"),
      uploadControl(src ? "更换封面图或拖入图片" : "点击或拖入封面图", (file) => acceptImage(file, null), src ? () => removeImage(null) : null),
      grid, positions
    );
  }

  function writingInput(workspace, trackId, useAngle) {
    const range = rangeFor(workspace, trackId);
    if (!workspace.topic.trim()) {
      $("writing-topic").reportValidity();
      throw new Error("请先填写选题。");
    }
    if (!range) {
      $("custom-min-words").focus();
      throw new Error("请填写有效的目标字数区间，最大值需大于或等于最小值。");
    }
    if (workspace.styleId === "custom" && !workspace.customStyle.trim()) {
      ui.customStyle.focus();
      throw new Error("请先填写自定义风格要求。");
    }
    const angle = useAngle && workspace.angleIndex !== null ? workspace.angles[workspace.angleIndex] : null;
    if (useAngle && !angle) throw new Error("请先选择一个写作角度。");
    return {
      trackId, topic: workspace.topic.trim(), material: workspace.material, eventDate: trackId === "ai" ? workspace.eventDate : "",
      styleId: workspace.styleId, customStyle: workspace.styleId === "custom" ? workspace.customStyle : "",
      requirements: workspace.requirements, minWords: range.minWords, maxWords: range.maxWords, angle,
      includeImages: trackId === "ai" && workspace.includeImages
    };
  }

  async function runTask(kind, input, override, commit) {
    const trackId = state.track;
    const workspace = current();
    if (jobs.has(trackId)) return;
    const controller = new AbortController();
    const labels = { angles: "正在拆解写作角度…", article: "正在生成初稿…", refine: "正在精修选段…" };
    const job = { controller, label: labels[kind] };
    jobs.set(trackId, job);
    updateBusy();
    try {
      const result = await Router.generate(kind, input, {
        modelOverride: override,
        signal: controller.signal,
        onToast: (message) => { toast(Prompts.getTrack(trackId).label + " · " + message); },
        onFallback: (message) => {
          if (state.track === trackId && mode === "workbench") fallbackNotice(message);
          else trackNotices.set(trackId, message);
        }
      });
      if (controller.signal.aborted || state.workspaces[trackId] !== workspace) return;
      commit(workspace, result);
      persist();
      if (state.track === trackId) {
        renderAngles();
        renderOutput();
        if (kind === "article") renderCover();
        if (kind === "angles" && mode === "workbench" && !scenery && !document.querySelector("dialog[open]")) $("canvas-angles").focus();
      }
      let message = ({ angles: "已拆解三个角度。", article: "初稿已生成。", refine: "已更新所选段落。" })[kind];
      if (kind === "article" && input.includeImages) {
        message = await illustrateArticle(trackId, workspace, job);
      }
      if (state.track === trackId && mode === "workbench") toast(message);
    } catch (error) {
      if (state.track === trackId) toast(error.name === "AbortError" ? "已停止生成。" : error.message);
    } finally {
      if (jobs.get(trackId) === job) jobs.delete(trackId);
      if (state.track === trackId) updateBusy();
    }
  }

  async function illustrateArticle(trackId, workspace, job) {
    const article = workspace.article;
    const plan = imagePlanFor(article);
    const entry = state.history[0];
    const signal = job.controller.signal;
    job.label = "初稿已生成，正在查找高清配图…";
    if (state.track === trackId) updateBusy();
    try {
      const images = await Router.findIllustrations(plan, signal);
      if (signal.aborted || state.workspaces[trackId] !== workspace || workspace.article !== article) return "已停止配图，正文已保留。";
      for (const { slot, ...stock } of images) {
        const index = slot - 1;
        if (workspace.photos[index].id) continue;
        workspace.photos[index].stock = stock;
        if (state.history.includes(entry)) entry.workspace.photos[index].stock = stock;
      }
      persist();
      if (state.track === trackId) renderOutput();
      const missing = plan.filter(({ slot }) => !workspace.photos[slot - 1].stock && !workspace.photos[slot - 1].id);
      return missing.length
        ? "初稿已生成。" + missing.map(({ slot }) => figureLabel(slot)).join("、") + "未找到可用高清图。"
        : "初稿和配图已生成。";
    } catch (error) {
      if (signal.aborted) return "已停止配图，正文已保留。";
      return "初稿已生成。自动配图失败：" + (error instanceof TypeError ? "无法连接 Pexels，请检查网络。" : error.message);
    }
  }

  function runWriting(kind, useAngle = false) {
    const trackId = state.track;
    const workspace = current();
    let input;
    try { input = writingInput(workspace, trackId, useAngle); } catch (error) {
      toast(error.message);
      return;
    }
    if (kind === "article") closeRefinement();
    runTask(kind, input, workspace.modelOverride, (target, result) => {
      if (kind === "angles") {
        target.angles = result.data.angles;
        target.angleIndex = null;
        return;
      }
      const previous = state.history.find((entry) => entry.trackId === trackId && entry.time === target.article?.time);
      if (previous) {
        previous.workspace.photos = clone(target.photos);
        previous.workspace.cover = clone(target.cover);
      }
      const { photos, cover } = defaultWorkspace(trackId);
      const time = new Date().toISOString();
      target.article = {
        ...result.data, model: result.model, time,
        minWords: input.minWords, maxWords: input.maxWords,
        includeImages: input.includeImages
      };
      target.photos = photos;
      target.cover = cover;
      if (!useAngle && target.angleIndex === null) target.angles = [];
      target.undo = null;
      const snapshot = clone(target);
      state.history.unshift({ id: identifier(), trackId, time, workspace: snapshot });
      collectImages();
    });
  }

  function viewHistory() {
    historyFilter = "all";
    ui.historySelect.value = "all";
    renderHistory();
    showDialog($("history-dialog"));
  }

  function renderHistory() {
    const entries = state.history.filter((record) => historyFilter === "all" || record.trackId === historyFilter);
    $("history-empty").hidden = entries.length > 0;
    $("history-list").replaceChildren(...entries.map((record) => {
      const article = record.workspace.article;
      const track = Prompts.getTrack(record.trackId);
      const stamp = new Date(record.time);
      const time = Number.isNaN(stamp.valueOf()) ? "" : historyDate.format(stamp);
      const info = [track.label, time, article.model].filter(Boolean).join(" · ");
      const restore = button("回看素材与正文");
      restore.addEventListener("click", () => {
        jobs.get(record.trackId)?.controller.abort();
        state.workspaces[record.trackId] = normalizeWorkspace(record.trackId, clone(record.workspace));
        collectImages();
        $("history-dialog").close();
        selectTrack(record.trackId, true);
        toast("已恢复该次写作的素材和正文。");
      });
      return create("li", {}, [
        elementWithText("strong", article.title || "未命名"),
        elementWithText("p", info, "status-text"),
        restore
      ]);
    }));
  }

  function openRefinement(paragraph) {
    if (jobs.has(state.track)) return;
    const article = current().article;
    const index = Number(paragraph.dataset.paragraphIndex);
    const source = article?.body.split(/\r\n?|\n/)[index];
    if (!source) return;
    selection = { trackId: state.track, index, source, article };
    $("refine-instruction").value = "";
    setOptions(ui.refineModel, modelOptions("精修模型 · 跟随写前设置"), "");
    ui.refineUndo.disabled = !current().undo;
    const toolbar = $("refine-toolbar");
    toolbar.hidden = false;
    const box = paragraph.getBoundingClientRect();
    const width = Math.min(570, window.innerWidth - 24);
    const left = Math.max(width / 2 + 12, Math.min(window.innerWidth - width / 2 - 12, box.left + box.width / 2));
    toolbar.style.setProperty("--refine-left", left + "px");
    const height = toolbar.offsetHeight;
    const below = box.bottom + 8;
    const top = below + height <= window.innerHeight - 12 ? below : box.top - height - 8;
    toolbar.style.setProperty("--refine-top", Math.max(12, top) + "px");
    toolbar.style.setProperty("--refine-bottom", "auto");
    $("refine-instruction").focus({ preventScroll: true });
  }

  function closeRefinement() {
    selection = null;
    $("refine-toolbar").hidden = true;
  }

  function runRefinement() {
    const edit = selection;
    const workspace = current();
    const instruction = $("refine-instruction").value.trim();
    if (!edit || workspace.article !== edit.article || edit.trackId !== state.track || !instruction) return;
    const lines = edit.article.body.split(/\r\n?|\n/);
    const prefix = edit.source.match(/^\s*(?:>\s+|[-+*]\s+|\d+[.)]\s+)/)?.[0] || "";
    const input = {
      trackId: state.track, paragraph: edit.source.slice(prefix.length).trim(), instruction,
      previous: lines.slice(0, edit.index).reverse().find((line) => line.trim()),
      next: lines.slice(edit.index + 1).find((line) => line.trim())
    };
    runTask("refine", input, ui.refineModel.value || workspace.modelOverride, (target, result) => {
      if (target.article !== edit.article) return;
      const replacement = prefix + result.data.paragraph;
      if (edit.source !== replacement) {
        target.undo = { body: target.article.body };
        lines[edit.index] = replacement;
        target.article = { ...target.article, body: lines.join("\n") };
      }
      if (state.track === edit.trackId) closeRefinement();
    });
  }

  function undoRefinement() {
    const workspace = current();
    if (!workspace.article || !workspace.undo || jobs.has(state.track)) return;
    workspace.article = { ...workspace.article, body: workspace.undo.body };
    workspace.undo = null;
    closeRefinement();
    renderOutput();
    updateBusy();
    persist();
    toast("已撤销上一处精修。");
  }

  function clearCanvas() {
    const workspace = current();
    const hasContents = workspace.article || workspace.angles.length || workspace.cover.id || workspace.photos.some((photo) => photo.id || photo.stock) || jobs.has(state.track);
    if (!hasContents || !window.confirm("清空当前轨道的角度、正文、封面和配图？")) return;
    jobs.get(state.track)?.controller.abort();
    const base = defaultWorkspace(state.track);
    Object.assign(workspace, { article: null, undo: null, cover: base.cover, photos: base.photos, angles: [], angleIndex: null });
    closeRefinement();
    collectImages();
    renderAngles();
    renderOutput();
    renderCover();
    updateBusy();
    persist();
  }

  function renderPexels() {
    const workspace = current();
    const plan = imagePlanFor(workspace.article);
    $("pexels-empty").hidden = plan.length > 0;
    $("pexels-list").replaceChildren(...plan.map(({ slot, keyword, caption }) => {
      const link = create("a", { textContent: keyword, href: Format.pexelsLink(keyword), target: "_blank", rel: "noopener noreferrer" });
      const item = create("li", {}, [elementWithText("strong", figureLabel(slot) + " · "), link]);
      if (caption) item.append(elementWithText("p", caption));
      const stock = workspace.photos[slot - 1]?.stock;
      if (stock) item.append(create("a", {
        textContent: stock.photographer ? stock.photographer + " · Pexels" : "查看 Pexels 原图",
        href: stock.page, target: "_blank", rel: "noopener noreferrer"
      }));
      return item;
    }));
    showDialog($("pexels-dialog"));
  }

  async function copyOutput(format) {
    const workspace = current();
    if (!workspace.article) return;
    try {
      const html = format === "text" ? "" : Format.compile(workspace.article, photosFor(workspace));
      const plain = format === "html" ? html : Format.plainText(workspace.article);
      await Format.copy(plain, format === "rich" ? html : "");
      toast("已复制到剪贴板。");
    } catch (error) { toast(error.message); }
  }

  function updateProviderFields() {
    const provider = $("api-provider").value;
    document.querySelectorAll("[data-provider-fields]").forEach((group) => {
      group.hidden = group.dataset.providerFields !== provider;
    });
    $("gemini-custom-model-field").hidden = $("gemini-model").value !== Models.customModelId;
  }

  function resetSecrets() {
    document.querySelectorAll("[data-key-target]").forEach((control) => {
      $(control.dataset.keyTarget).type = "password";
      control.setAttribute("aria-pressed", "false");
    });
  }

  function openApi() {
    const config = Router.loadConfig();
    $("api-provider").value = config.provider;
    ui.smart.checked = config.smartRouting;
    ui.search.checked = config.googleSearch;
    for (const provider of ["gemini", "deepseek"]) {
      const items = Models.providers[provider].models.map((item) => [item.id, item.label]);
      if (!items.some(([id]) => id === config[provider].model)) items.push([config[provider].model, config[provider].model]);
      setOptions($(provider + "-model"), items, config[provider].model);
    }
    $("gemini-custom-model").value = config.gemini.customModel;
    $("deepseek-base-url").value = config.deepseek.baseUrl;
    $("custom-display-name").value = config.custom.displayName;
    $("custom-model").value = config.custom.model;
    $("custom-base-url").value = config.custom.baseUrl;
    $("pexels-key").value = config.pexelsKey;
    providers.forEach((provider) => { $(provider + "-key").value = config[provider].key; });
    $("api-status").textContent = "";
    resetSecrets();
    updateProviderFields();
    showDialog($("api-dialog"));
  }

  function apiFormConfig() {
    return {
      provider: $("api-provider").value, smartRouting: ui.smart.checked, googleSearch: ui.search.checked,
      pexelsKey: $("pexels-key").value,
      gemini: { model: $("gemini-model").value, customModel: $("gemini-custom-model").value, key: $("gemini-key").value },
      deepseek: { model: $("deepseek-model").value, baseUrl: $("deepseek-base-url").value, key: $("deepseek-key").value },
      custom: {
        displayName: $("custom-display-name").value, model: $("custom-model").value,
        baseUrl: $("custom-base-url").value, key: $("custom-key").value
      }
    };
  }

  function saveApi(event) {
    event.preventDefault();
    const config = apiFormConfig();
    const hasSaved = Router.saveConfig(config);
    $("api-dialog").close();
    setOptions(ui.model, modelOptions("跟随 API 配置 · " + Router.resolveRoute({ trackId: state.track }).label), current().modelOverride);
    toast(hasSaved ? "API 配置已保存。" : "本地存储不可用，API 配置仅保留在当前会话。");
  }

  async function testApi() {
    const config = apiFormConfig();
    const dialog = $("api-dialog");
    const status = $("api-status");
    const controller = new AbortController();
    const cancel = () => controller.abort();
    dialog.addEventListener("close", cancel, { once: true });
    ui.test.disabled = true;
    status.textContent = "正在测试 " + Models.providers[config.provider].label + "…";
    try {
      const result = await Router.testConnection({
        config, modelOverride: config.provider, signal: controller.signal,
        onToast: (message) => { status.textContent = message; toast(message); }
      });
      if (!controller.signal.aborted) status.textContent = "连接成功 · " + result.model;
    } catch (error) {
      if (!controller.signal.aborted) status.textContent = "连接失败 · " + error.message;
    } finally {
      ui.test.disabled = false;
      dialog.removeEventListener("close", cancel);
    }
  }

  function bind() {
    $("enter-workbench").addEventListener("click", () => selectTrack(state.track, true));
    document.querySelectorAll("[data-write-track]").forEach((control) => {
      control.addEventListener("click", () => selectTrack(control.dataset.writeTrack));
    });
    $("return-entry").addEventListener("click", () => {
      mode = "entry";
      scenery = false;
      closeRefinement();
      applyScene();
    });
    function changeTheme(value) {
      state.theme = value;
      applyScene();
      scheduleSave();
    }
    $("entry-theme").addEventListener("change", () => changeTheme($("entry-theme").value));
    document.querySelectorAll("[data-theme-id]").forEach((control) => {
      control.addEventListener("click", () => changeTheme(control.dataset.themeId));
    });
    ["entry", "workbench"].forEach((view) => {
      $(view + "-motion").addEventListener("click", () => {
        state.motion = !state.motion;
        applyScene();
        scheduleSave();
      });
      $(view + "-scenery").addEventListener("click", () => {
        scenery = !scenery;
        closeRefinement();
        applyScene();
      });
    });

    for (const [id, name] of [
      ["writing-topic", "topic"], ["writing-material", "material"], ["event-date", "eventDate"],
      ["writing-requirements", "requirements"], ["custom-style", "customStyle"],
      ["custom-min-words", "minWords"], ["custom-max-words", "maxWords"]
    ]) {
      $(id).addEventListener("input", (event) => {
        current()[name] = event.target.value;
        if (name === "minWords" || name === "maxWords") renderWordBadge();
        scheduleSave();
      });
    }
    ui.model.addEventListener("change", () => { current().modelOverride = ui.model.value; scheduleSave(); });
    $("auto-illustrate").addEventListener("change", (event) => {
      current().includeImages = event.target.checked;
      $("auto-illustrate-hint").hidden = !event.target.checked;
      scheduleSave();
    });
    ui.angleButton.addEventListener("click", () => runWriting("angles"));
    $("generate-from-angle").addEventListener("click", () => runWriting("article", true));
    $("angle-selection").addEventListener("change", (event) => {
      const workspace = current();
      workspace.angleIndex = Number(event.target.value);
      $("selected-angle-detail").replaceChildren(...angleDetails(workspace.angles[workspace.angleIndex]));
      scheduleSave();
    });
    $("writing-form").addEventListener("submit", (event) => { event.preventDefault(); runWriting("article"); });
    $("stop-generation").addEventListener("click", () => jobs.get(state.track)?.controller.abort());

    $("copy-article").addEventListener("click", () => copyOutput("text"));
    $("copy-wechat").addEventListener("click", () => copyOutput("rich"));
    ui.copyHtml.addEventListener("click", () => copyOutput("html"));
    ui.exportMarkdown.addEventListener("click", () => {
      try { Format.downloadMarkdown(current().article); } catch (error) { toast(error.message); }
    });
    ui.clear.addEventListener("click", clearCanvas);
    ui.undo.addEventListener("click", undoRefinement);
    ui.refineUndo.addEventListener("click", undoRefinement);
    $("open-pexels").addEventListener("click", renderPexels);
    for (const container of [ui.wechat, $("essay-preview")]) {
      container.addEventListener("click", (event) => {
        const paragraph = event.target.closest("[data-paragraph-index]");
        if (paragraph && !window.getSelection()?.toString()) openRefinement(paragraph);
      });
      container.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        const paragraph = event.target.closest("[data-paragraph-index]");
        if (!paragraph) return;
        event.preventDefault();
        openRefinement(paragraph);
      });
    }
    $("close-refinement").addEventListener("click", closeRefinement);
    $("refine-toolbar").addEventListener("submit", (event) => { event.preventDefault(); runRefinement(); });

    $("open-guidelines").addEventListener("click", () => {
      $("guidelines-content").textContent = Prompts.getGuidelines(state.track);
      showDialog($("guidelines-dialog"));
    });
    $("open-history").addEventListener("click", viewHistory);
    ui.historySelect.addEventListener("change", () => { historyFilter = ui.historySelect.value; renderHistory(); });
    $("open-api").addEventListener("click", openApi);
    $("api-provider").addEventListener("change", updateProviderFields);
    $("gemini-model").addEventListener("change", updateProviderFields);
    $("api-form").addEventListener("submit", saveApi);
    $("api-dialog").addEventListener("close", resetSecrets);
    ui.test.addEventListener("click", testApi);
    document.querySelectorAll("[data-key-target]").forEach((control) => {
      control.addEventListener("click", () => {
        const input = $(control.dataset.keyTarget);
        const reveal = input.type === "password";
        input.type = reveal ? "text" : "password";
        control.setAttribute("aria-pressed", String(reveal));
      });
    });
    document.querySelectorAll("[data-close-dialog]").forEach((control) => {
      control.addEventListener("click", () => $(control.dataset.closeDialog).close());
    });
    document.querySelectorAll("dialog:not(#offline-notice)").forEach((dialog) => {
      dialog.addEventListener("close", () => {
        if (!deferredNotice) return;
        const message = deferredNotice;
        deferredNotice = "";
        fallbackNotice(message);
      });
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (selection) closeRefinement();
      else if (scenery) { scenery = false; applyScene(); }
    });
    window.addEventListener("pagehide", persist);
  }

  function init() {
    if (initialized) return;
    initialized = true;
    state = loadState();
    ui = mountUI();
    bind();
    updateClock();
    setInterval(updateClock, 1000);
    applyScene();
    renderWorkspace();
  }

  EWB.App = { init, toast, getSceneState: sceneState, switchTrack: (trackId) => selectTrack(trackId, true) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
}());
