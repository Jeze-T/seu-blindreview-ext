/**
 * SEU 盲审结果查询 - Content Script
 * 
 * 安全说明：
 * - 本脚本仅在 ehall.seu.edu.cn 域名下运行（manifest 已限制 host_permissions）
 * - 使用当前页面的会话 Cookie 发起请求（与正常浏览器操作等同），不存储任何凭据
 * - 查询结果仅展示在本地弹窗，不上传至任何第三方服务器
 * - 所有网络请求均通过 HTTPS 进行
 */

const API_URL =
  "https://ehall.seu.edu.cn/gsapp/sys/wddbsqappseu/modules/xsbdjcsq/lwssjgcx.do";

// ─── 工具函数 ─────────────────────────────────────────────────────────────────

/**
 * 发起 POST 请求获取盲审数据
 * 使用 credentials: 'include' 携带当前会话 Cookie，复用已登录状态
 */
async function fetchBlindReviewData() {
  const response = await fetch(API_URL, {
    method: "POST",
    credentials: "include",           // 携带当前页面 Cookie，无需额外存储凭据
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      "Accept": "application/json, text/javascript, */*; q=0.01",
      "Referer": "https://ehall.seu.edu.cn/gsapp/sys/wddbsqappseu/index.do"
    },
    body: ""                           // 根据实际接口参数按需填写
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  const data = await response.json();
  return data;
}

/**
 * 从响应数据中提取 PSCJ 字段
 * 支持多种常见响应结构，尽量兼容不同版本接口
 */
function extractPSCJ(data) {
  // 接口结构已确认：{"code":"0","datas":{"lwssjgcx":{"totalSize":N,"rows":[...]}}}
  if (data?.code !== "0") {
    throw new Error(`接口返回异常 code=${data?.code}`);
  }

  const rows = data?.datas?.lwssjgcx?.rows;
  if (!Array.isArray(rows) || rows.length === 0) return null;

  return rows.map((row, idx) => parseSingleRecord(row, idx + 1));
}

function parseSingleRecord(record, expertIndex) {
  const label = `专家 ${expertIndex}`;

  // PSCJ 为 null 表示专家尚未评审，区别于字段缺失
  const pscjRaw = record?.PSCJ;
  const pscjDisplay =
    pscjRaw !== null && pscjRaw !== undefined
      ? String(pscjRaw)
      : null;   // null = 待评审

  return {
    label,
    PSCJ: pscjDisplay,          // null 表示尚未出分
    SJLY: record?.SJLY ?? null, // 数据来源
    CZSM: record?.CZSM ?? null, // 操作说明/备注
    XWSQZT: record?.XWSQZT ?? null, // 学位申请状态
    raw: record                 // 保留完整原始数据供调试
  };
}

// ─── UI 相关 ──────────────────────────────────────────────────────────────────

/** 注入弹窗样式（仅注入一次） */
function injectStyles() {
  if (document.getElementById("seu-blind-review-styles")) return;
  const style = document.createElement("style");
  style.id = "seu-blind-review-styles";
  style.textContent = `
    #seu-blind-review-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, .55);
      z-index: 2147483646;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
      animation: seu-fadein .25s ease;
    }
    @keyframes seu-fadein {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    #seu-blind-review-modal {
      background: #fff;
      border-radius: 16px;
      padding: 32px 36px;
      min-width: 360px;
      max-width: 520px;
      box-shadow: 0 24px 64px rgba(0,0,0,.25);
      position: relative;
      animation: seu-slideup .3s cubic-bezier(.16,1,.3,1);
    }
    @keyframes seu-slideup {
      from { transform: translateY(20px); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }
    #seu-blind-review-modal h2 {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 700;
      color: #1a1a2e;
    }
    #seu-blind-review-modal .seu-subtitle {
      font-size: 13px;
      color: #888;
      margin-bottom: 24px;
    }
    .seu-expert-card {
      background: #f5f7ff;
      border-radius: 12px;
      padding: 18px 20px;
      margin-bottom: 14px;
      border-left: 4px solid #4f6ef7;
    }
    .seu-expert-label {
      font-size: 13px;
      color: #666;
      margin-bottom: 6px;
    }
    .seu-score-row {
      display: flex;
      align-items: baseline;
      gap: 8px;
    }
    .seu-score-value {
      font-size: 38px;
      font-weight: 800;
      color: #4f6ef7;
      line-height: 1;
    }
    .seu-score-unit {
      font-size: 14px;
      color: #aaa;
    }
    .seu-meta {
      font-size: 12px;
      color: #999;
      margin-top: 6px;
    }
    .seu-pending {
      border-left-color: #f0a500 !important;
      background: #fffbf0 !important;
    }
    .seu-score-pending {
      font-size: 18px;
      color: #f0a500;
      font-weight: 600;
    }
    .seu-notice {
      font-size: 13px;
      color: #888;
      text-align: center;
      margin-top: 4px;
      padding: 10px 0 2px;
      border-top: 1px solid #f0f0f0;
    }
    .seu-error-card {
      background: #fff3f3;
      border-left: 4px solid #e74c3c;
      border-radius: 12px;
      padding: 16px 20px;
      color: #c0392b;
      font-size: 14px;
    }
    .seu-error-detail {
      font-size: 12px;
      color: #aaa;
      margin-top: 8px;
      word-break: break-all;
    }
    #seu-blind-review-modal .seu-close-btn {
      position: absolute;
      top: 16px;
      right: 18px;
      background: none;
      border: none;
      font-size: 20px;
      cursor: pointer;
      color: #aaa;
      line-height: 1;
      padding: 4px;
    }
    #seu-blind-review-modal .seu-close-btn:hover { color: #555; }
    .seu-footer {
      margin-top: 20px;
      font-size: 11px;
      color: #ccc;
      text-align: center;
    }
    .seu-loading {
      text-align: center;
      padding: 20px 0 8px;
      color: #666;
      font-size: 15px;
    }
    .seu-spinner {
      display: inline-block;
      width: 28px;
      height: 28px;
      border: 3px solid #e0e4ff;
      border-top-color: #4f6ef7;
      border-radius: 50%;
      animation: seu-spin .7s linear infinite;
      vertical-align: middle;
      margin-right: 10px;
    }
    @keyframes seu-spin {
      to { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(style);
}

/** 创建并显示弹窗 */
function showModal(contentHtml) {
  // 若已有弹窗则先移除
  document.getElementById("seu-blind-review-overlay")?.remove();

  injectStyles();

  const overlay = document.createElement("div");
  overlay.id = "seu-blind-review-overlay";
  overlay.innerHTML = `
    <div id="seu-blind-review-modal" role="dialog" aria-modal="true" aria-label="盲审结果">
      <button class="seu-close-btn" id="seu-close-btn" title="关闭" aria-label="关闭弹窗">✕</button>
      <h2>📋 论文盲审结果</h2>
      <p class="seu-subtitle">数据来源：东南大学研究生系统 · 仅本地展示</p>
      ${contentHtml}
      <p class="seu-footer">本插件不上传任何数据，结果仅展示于本地浏览器</p>
    </div>
  `;
  document.body.appendChild(overlay);

  // 关闭按钮
  document.getElementById("seu-close-btn").addEventListener("click", closeModal);
  // 点击遮罩关闭
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });
  // ESC 关闭
  document.addEventListener("keydown", handleEsc);
}

function closeModal() {
  document.getElementById("seu-blind-review-overlay")?.remove();
  document.removeEventListener("keydown", handleEsc);
}

function handleEsc(e) {
  if (e.key === "Escape") closeModal();
}

/** 渲染加载中状态 */
function showLoading() {
  showModal(`
    <div class="seu-loading">
      <span class="seu-spinner"></span>正在查询盲审结果…
    </div>
  `);
}

/** 渲染评分卡片 */
function renderResults(results) {
  if (!results || (Array.isArray(results) && results.length === 0)) {
    showModal(`
      <div class="seu-error-card">
        暂未查询到盲审结果，可能结果尚未录入系统，请稍后再试。
      </div>
    `);
    return;
  }

  const items = Array.isArray(results) ? results : [results];

  // 统计是否所有专家均未出分
  const allPending = items.every((r) => r.PSCJ === null);

  const cards = items.map((r) => {
    const isPending = r.PSCJ === null;
    const meta = [
      r.CZSM   ? `备注：${sanitize(r.CZSM)}`        : null,
      r.XWSQZT ? `申请状态：${sanitize(r.XWSQZT)}` : null,
    ].filter(Boolean).join(" · ");

    return `
      <div class="seu-expert-card${isPending ? " seu-pending" : ""}">
        <div class="seu-expert-label">${sanitize(r.label)}</div>
        <div class="seu-score-row">
          ${isPending
            ? `<span class="seu-score-pending">⏳ 待评审</span>`
            : `<span class="seu-score-value">${sanitize(r.PSCJ)}</span>
               <span class="seu-score-unit">分</span>`
          }
        </div>
        ${meta ? `<div class="seu-meta">${meta}</div>` : ""}
      </div>
    `;
  }).join("");

  // 全部待评审时附加提示
  const notice = allPending
    ? `<div class="seu-notice">两位专家评分均未录入，请耐心等待后再查询。</div>`
    : "";

  showModal(cards + notice);
}

/** 渲染错误 */
function renderError(err) {
  showModal(`
    <div class="seu-error-card">
      查询失败，请确认已登录教务系统后重试。
      <div class="seu-error-detail">${sanitize(err.message)}</div>
    </div>
  `);
}

// ─── 安全工具 ─────────────────────────────────────────────────────────────────

/** 简单 HTML 转义，防止响应数据中的 XSS */
function sanitize(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** 脱敏专家编号：仅显示首尾各 2 位 */
function maskExpertId(id) {
  const s = String(id);
  if (s.length <= 4) return "****";
  return s.slice(0, 2) + "*".repeat(s.length - 4) + s.slice(-2);
}

// ─── 主流程 ───────────────────────────────────────────────────────────────────

async function queryAndShow() {
  showLoading();
  try {
    const data = await fetchBlindReviewData();
    const results = extractPSCJ(data);
    renderResults(results);

    // 将结果缓存到 storage（仅本地，不外传），供 popup 读取
    chrome.storage.local.set({
      seuBlindReview: {
        results,
        rawData: data,
        fetchedAt: new Date().toISOString()
      }
    });
  } catch (err) {
    renderError(err);
  }
}

// ─── 监听来自 popup 的消息 ────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action === "QUERY_BLIND_REVIEW") {
    queryAndShow();
    sendResponse({ ok: true });
  }
  return true; // 保持消息通道开放
});
