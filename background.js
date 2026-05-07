/**
 * Background Service Worker
 * 轻量级，仅用于保持扩展生命周期，无需额外逻辑
 */
chrome.runtime.onInstalled.addListener(() => {
  console.log("[SEU盲审插件] 已安装");
});
