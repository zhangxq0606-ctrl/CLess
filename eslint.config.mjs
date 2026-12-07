import pluginVue from "eslint-plugin-vue";

const vueBaseProcessor = pluginVue.processors[".vue"];

// 兼容 uni-app JS 条件编译（// #ifdef / // #ifndef）：双分支分别检查并保行号，防同变量双声明误报解析错误
function maskUniConditionals(text, dropDirective) {
  const lines = text.split("\n");
  const stack = [];
  let inScript = false;
  return lines.map((line) => {
    if (/<script\b/i.test(line)) inScript = true;
    if (/<\/script>/i.test(line)) inScript = false;
    if (!inScript) return line;
    const mIf = line.match(/^\s*\/\/\s*#(ifdef|ifndef)\b/);
    if (mIf) {
      stack.push(mIf[1] === dropDirective);
      return line;
    }
    if (/^\s*\/\/\s*#endif\b/.test(line)) {
      stack.pop();
      return line;
    }
    if (stack.some(Boolean)) return "// [uni-conditional-masked]";
    return line;
  }).join("\n");
}

const uniVueProcessor = {
  preprocess(text, filename) {
    if (!/\/\/\s*#if(n)?def\b/.test(text)) {
      return vueBaseProcessor.preprocess(text, filename);
    }
    const [a] = vueBaseProcessor.preprocess(maskUniConditionals(text, "ifndef"), filename);
    const [b] = vueBaseProcessor.preprocess(maskUniConditionals(text, "ifdef"), filename);
    return [a, b];
  },
  postprocess(messages, filename) {
    if (messages.length <= 1) return vueBaseProcessor.postprocess(messages, filename);
    const [msgsA, msgsB] = messages.map((list) => vueBaseProcessor.postprocess([list], filename));
    const keyOf = (m) => `${m.ruleId || ""}:${m.line}:${m.column}:${m.message}`;
    const unusedInB = new Set(msgsB.filter((m) => m.ruleId === "no-unused-vars").map(keyOf));
    const seen = new Set();
    const merged = [];
    for (const m of [...msgsA, ...msgsB]) {
      const key = keyOf(m);
      if (m.ruleId === "no-unused-vars" && !unusedInB.has(key)) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(m);
    }
    return merged;
  },
  supportsAutofix: false,
};

const TARGET_FILES = [
  "app/src/**/*.{js,mjs,vue}",
  "src/**/*.{js,mjs}",
  "scripts/**/*.{js,mjs}",
  "website/**/*.{js,mjs}",
];

const COMMON_JS_GLOBALS = {
  globalThis: "readonly",
  console: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  setInterval: "readonly",
  clearInterval: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  TextDecoder: "readonly",
  TextEncoder: "readonly",
  fetch: "readonly",
  AbortController: "readonly",
  Headers: "readonly",
  Request: "readonly",
  Response: "readonly",
  Promise: "readonly",
  Map: "readonly",
  Set: "readonly",
  Uint8Array: "readonly",
  ArrayBuffer: "readonly",
  DataView: "readonly",
  atob: "readonly",
  btoa: "readonly",
};

const APP_GLOBALS = {
  ...COMMON_JS_GLOBALS,
  uni: "readonly",
  plus: "readonly",
  getApp: "readonly",
  getCurrentPages: "readonly",
  window: "readonly",
  document: "readonly",
  navigator: "readonly",
  location: "readonly",
  localStorage: "readonly",
  caches: "readonly",
  FileReader: "readonly",
  defineProps: "readonly",
  defineEmits: "readonly",
  defineExpose: "readonly",
  withDefaults: "readonly",
};

const NODE_GLOBALS = {
  ...COMMON_JS_GLOBALS,
  process: "readonly",
  Buffer: "readonly",
  WebSocket: "readonly",
};

const BROWSER_SCRIPT_GLOBALS = {
  ...COMMON_JS_GLOBALS,
  window: "readonly",
  document: "readonly",
  navigator: "readonly",
  location: "readonly",
  localStorage: "readonly",
};

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "app/unpackage/**",
      "website-dist/**",
      ".tmp/**",
      ".wrangler/**",
    ],
  },
  ...pluginVue.configs["flat/base"],
  {
    files: TARGET_FILES,
    rules: {
      "no-empty": ["error", { allowEmptyCatch: false }],
      "no-unused-vars": ["error", {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        caughtErrors: "all",
        caughtErrorsIgnorePattern: "^_",
      }],
      "no-debugger": "error",
      "no-dupe-keys": "error",
      "no-duplicate-case": "error",
      "no-unreachable": "error",
      "no-undef": "error",
      "valid-typeof": "error",
      "use-isnan": "error",
    },
  },
  {
    files: ["app/src/**/*.{js,mjs,vue}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: APP_GLOBALS,
    },
  },
  {
    files: ["app/src/**/*.vue"],
    processor: uniVueProcessor,
    rules: {
      "vue/no-unused-vars": "error",
    },
  },
  {
    files: ["src/**/*.{js,mjs}", "scripts/**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: NODE_GLOBALS,
    },
  },
  {
    files: ["website/_worker.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: COMMON_JS_GLOBALS,
    },
  },
  {
    files: ["website/app.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: BROWSER_SCRIPT_GLOBALS,
    },
  },
];
