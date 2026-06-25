"use strict";

// ---- IndexedDB: persist the _clips directory handle across popup sessions ----
const IDB_NAME = "devhub-clipper";
const IDB_STORE = "handles";
const HANDLE_KEY = "clipsDir";

function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbSet(key, val) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(val, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function idbGet(key) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const r = tx.objectStore(IDB_STORE).get(key);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

// ---- UI helpers ----
const $ = (id) => document.getElementById(id);
function setStatus(msg, cls) {
  const el = $("status");
  el.textContent = msg;
  el.className = "status" + (cls ? " " + cls : "");
}
function setFolderLabel(name) {
  $("folderName").textContent = "폴더: " + (name || "(미설정)");
}
function escapeHtml(s) {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
}

// ---- permission ----
async function ensurePermission(handle) {
  const opts = { mode: "readwrite" };
  if ((await handle.queryPermission(opts)) === "granted") return true;
  if ((await handle.requestPermission(opts)) === "granted") return true;
  return false;
}

// ---- filename ----
function kebab(s) {
  return (s || "clip")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['"`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "clip";
}
async function uniqueName(dir, desired) {
  let name = desired.endsWith(".md") ? desired : desired + ".md";
  const base = name.replace(/\.md$/, "");
  let i = 2;
  while (true) {
    try {
      await dir.getFileHandle(name, { create: false });
      name = base + "-" + i++ + ".md";
    } catch {
      return name;
    }
  }
}

// ---- markdown build ----
function buildMarkdown(article) {
  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    hr: "---",
  });
  if (window.turndownPluginGfm) td.use(window.turndownPluginGfm.gfm);
  const body = td.turndown(article.content || "");
  const today = new Date().toISOString().slice(0, 10);
  const titleEsc = (article.title || "untitled").replace(/"/g, '\\"');
  const fm = [
    "---",
    `title: "${titleEsc}"`,
    `source: "${article.url}"`,
    `clipped: ${today}`,
    "tags:",
    "  - clippings",
    "---",
    "",
  ].join("\n");
  return fm + body + "\n";
}

// ---- frontmatter split + rendered view ----
function splitFM(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  return m ? { fm: m[1], body: m[2] } : { fm: null, body: text };
}
function renderCurrent() {
  const { fm, body } = splitFM($("content").value);
  const html = window.marked ? window.marked.parse(body) : escapeHtml(body);
  $("rendered").innerHTML =
    (fm ? `<pre class="fm">${escapeHtml(fm)}</pre>` : "") + html;
}
function setMode(mode) {
  const view = mode === "view";
  if (view) renderCurrent();
  $("rendered").style.display = view ? "block" : "none";
  $("content").style.display = view ? "none" : "block";
  $("viewBtn").classList.toggle("active", view);
  $("editBtn").classList.toggle("active", !view);
}

// ---- state ----
let current = null;

// ---- extract + preview (no save) ----
async function preview() {
  setStatus("페이지 추출 중…");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) { setStatus("활성 탭을 찾을 수 없음.", "err"); return; }

  let results;
  try {
    results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["vendor/Readability.js", "extract.js"],
    });
  } catch (e) {
    setStatus("이 페이지에서는 추출 불가 (" + e.message + ")", "err");
    return;
  }
  const article = results && results[0] && results[0].result;
  if (!article || !article.content) { setStatus("본문 추출 실패.", "err"); return; }

  current = { ok: article.ok };
  $("content").value = buildMarkdown(article);
  $("filename").value = kebab(article.title) + ".md";
  $("charCount").textContent =
    $("content").value.length.toLocaleString() + "자" + (article.ok ? "" : " · ⚠ fallback 추출");
  $("previewArea").style.display = "block";
  $("save").disabled = false;
  setMode("view"); // default to readable rendered view
  setStatus("미리보기 생성됨. 뷰/편집 토글로 확인 후 저장.", "ok");
}

// ---- save (possibly edited) content ----
async function save() {
  const content = $("content").value;
  if (!content.trim()) { setStatus("저장할 내용이 없음.", "err"); return; }

  const handle = await idbGet(HANDLE_KEY);
  if (!handle) { setStatus("먼저 _clips 폴더를 설정하세요.", "err"); return; }
  if (!(await ensurePermission(handle))) {
    setStatus("폴더 권한 거부됨. 폴더를 다시 설정하세요.", "err"); return;
  }

  setStatus("저장 중…");
  try {
    const desired = kebab(($("filename").value || "clip").replace(/\.md$/, ""));
    const name = await uniqueName(handle, desired);
    const fh = await handle.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(content);
    await w.close();
    setStatus("✅ 저장: " + name, "ok");
    $("save").disabled = true;
  } catch (e) {
    setStatus("저장 실패: " + e.message, "err");
  }
}

// ---- pick folder ----
async function pickFolder() {
  try {
    const handle = await window.showDirectoryPicker({ mode: "readwrite" });
    await idbSet(HANDLE_KEY, handle);
    setFolderLabel(handle.name);
    setStatus("✅ 폴더 설정됨. (_clips 폴더를 골랐는지 확인)", "ok");
  } catch (e) {
    if (e && e.name === "AbortError") return;
    setStatus("폴더 설정 실패: " + e.message, "err");
  }
}

// ---- init ----
document.addEventListener("DOMContentLoaded", async () => {
  $("preview").addEventListener("click", preview);
  $("save").addEventListener("click", save);
  $("setFolder").addEventListener("click", pickFolder);
  $("viewBtn").addEventListener("click", () => setMode("view"));
  $("editBtn").addEventListener("click", () => setMode("edit"));
  $("content").addEventListener("input", () => {
    if (current) $("save").disabled = false;
    $("charCount").textContent = $("content").value.length.toLocaleString() + "자";
  });
  try {
    const handle = await idbGet(HANDLE_KEY);
    if (handle) setFolderLabel(handle.name);
  } catch {}
});
