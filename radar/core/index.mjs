// VEXORA · رادار السوق · الواجهة الموحّدة للنواة (تستخدمها دالة الخادم والاختبارات واستوديو الصور)
export * from "./feeds.mjs";
export * from "./text.mjs";
export * from "./classify.mjs";
export * from "./analysts.mjs";
export * from "./posts.mjs";
export * from "./pipeline.mjs";
export * from "./planner.mjs";
export { pickBackground, bgCategory, bgByCat, bgSiblings, BG_BASE, BG_CATS, creditLine } from "./backgrounds.mjs";
export * from "./phase3.mjs";
export * from "./guard.mjs";
export { SOURCES, SOURCE_GROUPS, headersFor, HEADERS } from "./sources.mjs";
export const RADAR_CORE_VERSION = "radar-core-2026-12-18.3";
