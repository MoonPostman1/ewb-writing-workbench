(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const defaultProvider = "gemini";
  const customModelId = "custom";
  const defaultGeminiModel = "gemini-4-hydrogen";
  const defaultDeepSeekModel = "deepseek-flash";
  const deepSeekFlashThinking = "deepseek-flash-thinking";
  const defaultDeepSeekBaseUrl = "https://api.deepseek.com";

  const providers = {
    gemini: {
      label: "Gemini",
      keyRequired: true,
      defaultModel: defaultGeminiModel,
      models: [
        { id: defaultGeminiModel, label: "Gemini 4 Hydrogen（默认推荐）" },
        { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
        { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
        { id: customModelId, label: "自定义模型 ID" }
      ]
    },
    deepseek: {
      label: "DeepSeek",
      keyRequired: true,
      defaultModel: defaultDeepSeekModel,
      defaultBaseUrl: defaultDeepSeekBaseUrl,
      models: [
        { id: defaultDeepSeekModel, label: "DeepSeek V4.1 Flash", thinking: false },
        { id: deepSeekFlashThinking, label: "DeepSeek V4.1 Flash（思考）", apiModel: defaultDeepSeekModel, thinking: true },
        { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro", thinking: true }
      ]
    },
    custom: {
      label: "自定义 OpenAI 兼容接口",
      keyRequired: false,
      defaultDisplayName: "自定义 OpenAI 兼容接口",
      defaultModel: "",
      defaultBaseUrl: ""
    }
  };

  const lengths = {
    ai: [
      { id: "1000-1500", label: "1000–1500 字", minWords: 1000, maxWords: 1500 },
      { id: "2000-3000", label: "2000–3000 字", minWords: 2000, maxWords: 3000 },
      { id: "3000-4000", label: "3000–4000 字", minWords: 3000, maxWords: 4000 },
      { id: "custom", label: "自定义", minWords: null, maxWords: null }
    ],
    essay: [
      { id: "500-800", label: "500–800 字", minWords: 500, maxWords: 800 },
      { id: "1200-1600", label: "1200–1600 字", minWords: 1200, maxWords: 1600 },
      { id: "custom", label: "自定义", minWords: null, maxWords: null }
    ]
  };
  const defaultLengths = { ai: "2000-3000", essay: "500-800" };

  function createDefaultConfig() {
    return {
      provider: defaultProvider,
      gemini: {
        model: defaultGeminiModel,
        customModel: "",
        key: ""
      },
      deepseek: {
        model: defaultDeepSeekModel,
        baseUrl: defaultDeepSeekBaseUrl,
        key: ""
      },
      custom: {
        displayName: providers.custom.defaultDisplayName,
        model: providers.custom.defaultModel,
        baseUrl: providers.custom.defaultBaseUrl,
        key: ""
      }
    };
  }

  function migrateGeminiModelId(modelId) {
    const id = typeof modelId === "string" ? modelId.trim() : "";
    return id === "" || /^gemini-2\.5-.+$/i.test(id) ? defaultGeminiModel : id;
  }

  function normalizeGeminiConfig(saved) {
    const model = migrateGeminiModelId(saved && saved.model);
    const customModel = typeof (saved && saved.customModel) === "string"
      ? saved.customModel.trim()
      : "";
    const key = typeof (saved && saved.key) === "string" ? saved.key : "";
    if (model === customModelId) {
      return { model, customModel: customModel ? migrateGeminiModelId(customModel) : "", key };
    }
    if (providers.gemini.models.some((option) => option.id === model)) {
      return { model, customModel: customModel ? migrateGeminiModelId(customModel) : "", key };
    }
    return { model: customModelId, customModel: model, key };
  }

  function migrateDeepSeekModelId(modelId) {
    const id = typeof modelId === "string" ? modelId.trim() : "";
    if (id === "deepseek-reasoner") return deepSeekFlashThinking;
    if (["", "deepseek-chat", "deepseek-v4-flash", "deepseek-v4-flash-vision-exp"].includes(id)) return defaultDeepSeekModel;
    return id;
  }

  function getMaxTokens(maxWords) {
    if (maxWords >= 3000) return 8192;
    if (maxWords >= 2000) return 6144;
    return 4096;
  }

  EWB.Models = {
    providers,
    defaultProvider,
    customModelId,
    lengths,
    defaultLengths,
    createDefaultConfig,
    migrateGeminiModelId,
    normalizeGeminiConfig,
    migrateDeepSeekModelId,
    getMaxTokens
  };
}());
