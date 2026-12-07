// 课表纯逻辑引擎统一出口（零框架依赖，100% 向后兼容旧导入路径，供 uni-app 与 Node 测试共同复用）
export * from "./constants.js";
export * from "./time.js";
export * from "./engine.js";
export * from "./storage-migration.js";
export * from "./ai-instruction.js";
export * from "./ai-context.js";
export * from "./ai-orchestrator.js";
export * from "./ai-client.js";
export * from "./release-meta.js";
export * from "./apk-verify.js";
