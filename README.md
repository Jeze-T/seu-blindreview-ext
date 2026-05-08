# SEU 盲审结果查询 Chrome 插件

自动从东南大学研究生教务系统查询论文盲审专家评分（PSCJ），登录后一键弹窗显示。

## 安装方法

1. 打开 Chrome，地址栏输入 `chrome://extensions/`
2. 右上角开启 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择本文件夹（`seu-blindreview-ext`）

## 使用方法

1. 登录 [东南大学教务系统](https://ehall.seu.edu.cn/gsapp/sys/wddbsqappseu/*default/index.do?t_s=1778206906664&EMAP_LANG=zh&THEME=indigo&amp_sec_version_=1&gid_=S3RHNWRlcnY2U3pNMzVNUzRaMnY3V3lIUEZRcUtEc3BubDJNUWhzRkphVHgrNHJ6MHhHaHJOcUdtVXYyNnhJdHBmakJJUzM2aThkbnhSWElQVkNUcnc9PQ#/xsbdjcsq)
2. 点击浏览器右上角扩展图标
3. 点击 **立即查询 PSCJ 评分**
4. 结果将在当前页面以弹窗形式显示

## 安全说明

| 安全项 | 说明 |
|--------|------|
| 域名限制 | 插件仅在 `ehall.seu.edu.cn` 域名下运行，无法访问其他网站 |
| Cookie 使用 | 使用已登录页面的会话 Cookie（`credentials: include`），不存储用户名/密码 |
| 数据不外传 | 查询结果仅存于浏览器本地 Storage，不上传任何第三方服务器 |
| XSS 防护 | 所有响应数据在渲染前均经过 HTML 转义 |
| HTTPS 强制 | 所有请求均通过 HTTPS 进行 |
| 最小权限 | 仅申请 `activeTab`、`scripting`、`storage` 三项必要权限 |

## 如果 PSCJ 显示"未找到"

这说明接口响应结构与预期不符。请：
1. 登录教务系统后，按 F12 打开开发者工具
2. 切换到 **Network** 标签，手动访问 `lwssjgcx.do` 接口
3. 查看 Response JSON 的实际字段名
4. 对应修改 `content.js` 中 `parseSingleRecord` 函数里的字段名

## 文件结构

```
seu-blindreview-ext/
├── manifest.json      # 插件配置（权限、域名限制等）
├── content.js         # 核心逻辑：发起请求、解析数据、显示弹窗
├── popup.html         # 插件弹窗界面
├── popup.js           # 弹窗交互逻辑
├── background.js      # Service Worker（轻量）
├── icon16.png
├── icon48.png
└── icon128.png
```
