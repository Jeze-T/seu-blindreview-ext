const btn = document.getElementById("query-btn");
const status = document.getElementById("status");
const cachedArea = document.getElementById("cached-area");

// ─── 加载缓存结果 ─────────────────────────────────────────────────────────────
chrome.storage.local.get("seuBlindReview", ({ seuBlindReview }) => {
  if (!seuBlindReview?.results) return;
  renderCached(seuBlindReview);
});

// ─── 查询按钮 ─────────────────────────────────────────────────────────────────
btn.addEventListener("click", async () => {
  btn.disabled = true;
  status.textContent = "正在查询…";

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  // 安全检查：仅在 SEU 教务系统内操作
  if (!tab?.url?.startsWith("https://ehall.seu.edu.cn/")) {
    status.textContent = "";
    cachedArea.innerHTML = `<p class="not-seu">⚠️ 请先在 SEU 教务系统页面打开本插件</p>`;
    btn.disabled = false;
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { action: "QUERY_BLIND_REVIEW" });
    status.textContent = "✅ 已在页面弹窗显示结果";
  } catch (e) {
    // Content script 可能未就绪，尝试注入后重试
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
      });
      await chrome.tabs.sendMessage(tab.id, { action: "QUERY_BLIND_REVIEW" });
      status.textContent = "✅ 已在页面弹窗显示结果";
    } catch (e2) {
      status.textContent = "❌ 注入失败，请刷新教务系统页面后重试";
    }
  }

  btn.disabled = false;

  // 500ms 后读取最新缓存
  setTimeout(() => {
    chrome.storage.local.get("seuBlindReview", ({ seuBlindReview }) => {
      if (seuBlindReview?.results) renderCached(seuBlindReview);
    });
  }, 800);
});

// ─── 渲染缓存结果 ─────────────────────────────────────────────────────────────
function renderCached({ results, fetchedAt }) {
  const items = Array.isArray(results) ? results : results ? [results] : [];
  if (items.length === 0) return;

  const scoreItems = items
    .map(
      (r) => `
      <div class="score-item">
        <div class="score-num">${sanitize(String(r.PSCJ))}</div>
        <div class="score-sub">${sanitize(r.label)}</div>
      </div>`
    )
    .join("");

  const timeStr = fetchedAt
    ? new Date(fetchedAt).toLocaleString("zh-CN", { hour12: false })
    : "";

  cachedArea.innerHTML = `
    <div class="cached-result">
      <div class="label">上次查询结果</div>
      <div class="score-row">${scoreItems}</div>
      ${timeStr ? `<div class="fetched-at">查询时间：${timeStr}</div>` : ""}
    </div>
  `;
}

function sanitize(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
