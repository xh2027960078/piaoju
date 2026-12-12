/* 外部文件「用票据管家打开」：类型选择 → 周期选择 → 正常导入流程 */

import { state, refresh } from './store.js';
import { sheet, toast, esc, icon } from './ui.js';
import { importFiles, detectImported, openInvoiceForm } from './forms.js';
import { rerender } from './render.js';
import { repo } from './db.js';

const bridge = window.Android || null;

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** 从 cache/share/<name> 分块读回，构造 File */
async function readIncomingFile(info) {
  if (!bridge || !bridge.cacheFileSize || !bridge.cacheFileRead) throw new Error('当前环境不支持外部打开');
  const size = bridge.cacheFileSize(info.name);
  if (!size || size < 0) throw new Error('文件读取失败');
  const CH = 1 << 20;
  const parts = [];
  for (let off = 0; off < size; off += CH) {
    const res = bridge.cacheFileRead(info.name, off, Math.min(CH, size - off));
    if (!res || String(res).indexOf('err') === 0) throw new Error('文件读取失败');
    parts.push(b64ToBytes(res));
  }
  const blob = new Blob(parts, { type: info.mime || 'application/octet-stream' });
  const name = info.label || info.name || '导入文件';
  try {
    return new File([blob], name, { type: blob.type, lastModified: Date.now() });
  } catch (e) {
    // 老 WebView 没有 File 构造器时退回 Blob 并补上名字/大小
    blob.name = name;
    blob.lastModified = Date.now();
    return blob;
  }
}

/** 第一步：作为票据 / 附件 */
function askKind() {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
    sheet({
      title: '导入到票据管家',
      body: `<p class="hint" style="margin:2px 2px 12px">这个文件要作为什么导入？</p>`,
      foot: `<button class="btn ghost" data-k="0">取消</button>
             <button class="btn soft" data-k="attachment">${icon('file')}作为附件</button>
             <button class="btn primary" data-k="invoice">${icon('doc')}作为票据</button>`,
      onMount(root, close) {
        root.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
          const v = b.dataset.k;
          finish(v === '0' ? null : v);
          close();
        }));
      },
      onClose() { finish(null); },
    });
  });
}

/** 第二步：选周期（未报销的排前面） */
function askPeriod() {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
    const list = [...state.periods].sort((a, b) => {
      const pa = a.reimbursed ? 1 : 0;
      const pb = b.reimbursed ? 1 : 0;
      if (pa !== pb) return pa - pb;
      return String(b.start || '').localeCompare(String(a.start || ''));
    });
    const body = list.length
      ? `<div class="pick-list">${list.map((p) => `
          <button class="pick-item" data-p="${p.id}">
            <span class="pick-name">${esc(p.name)}</span>
            <span class="pick-code">${esc(String(p.start || '').slice(5))}~${esc(String(p.end || '').slice(5))}</span>
          </button>`).join('')}</div>`
      : `<p class="hint" style="padding:18px 4px">还没有出差周期，先建一个再把文件放进去</p>`;
    sheet({
      title: '放进哪个周期',
      body,
      tall: list.length > 6,
      onMount(root, close) {
        root.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => {
          finish(b.dataset.p);
          close();
        }));
      },
      onClose() { finish(null); },
    });
  });
}

let busy = false;

export async function handleIncoming(json) {
  if (busy) return;
  let info = null;
  try { info = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return; }
  // 兼容单个 {name,...} 与多个 {files:[...]}
  const list = info && info.files ? info.files : (info && info.name ? [info] : []);
  if (!list.length) return;
  busy = true;
  try {
    const files = [];
    for (const it of list) {
      try { files.push(await readIncomingFile(it)); } catch (e) { /* 单个失败跳过 */ }
    }
    if (!files.length) { toast('文件读取失败', 'err'); return; }
    const kind = await askKind();
    if (!kind) return;
    if (!state.periods.length) {
      toast('请先新建一个出差周期', 'err');
      return;
    }
    const periodId = await askPeriod();
    if (!periodId) return;

    const added = await importFiles(periodId, kind, files);
    await refresh();
    rerender();
    if (!added.length) { toast('导入失败，文件可能为空', 'err'); return; }

    if (kind === 'invoice') {
      toast('已导入，正在识别金额…', 'ok');
      try { await detectImported(added, { budgetMs: 20000 }); } catch (e) { /* 识别失败不影响导入 */ }
      await refresh();
      rerender();
      const fresh = await repo.file(added[0].id);
      if (fresh) openInvoiceForm(fresh);
    } else {
      toast('已作为附件导入', 'ok');
    }
  } catch (e) {
    toast('导入失败：' + ((e && e.message) || '未知错误'), 'err');
  } finally {
    busy = false;
  }
}

/** 启动后取一次：页面没就绪时原生推送会丢，这里补一次 */
export function initIncoming() {
  window.__onIncomingFile = (json) => { handleIncoming(json); };
  try {
    if (bridge && bridge.takeIncomingJson) {
      const p = bridge.takeIncomingJson();
      if (p) setTimeout(() => handleIncoming(p), 400);
    }
  } catch (e) { /* 忽略 */ }
}
