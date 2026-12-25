/* ============================================================
 * 炫德2027演示稿 · 页面编辑模式
 *  ✎ 按钮（右上角）或按 Ctrl+E 进入：点击文字直接改，所见即所得
 *  保存：改动 POST 到本地同步服务器（127.0.0.1:8765/api/save）
 *        同时存 localStorage 兜底（断网/沙箱也不丢）
 *  加载：启动时从服务器拉 changes.json 应用历史改动
 * 改动记录格式：{ page, attr: zh|en|plain, old, new }
 * ============================================================ */
(function () {
  "use strict";
  var API = "http://127.0.0.1:8765";
  var LS_KEY = "xd2027_edits";
  var changes = [];          // 本次会话累计改动
  var editMode = false;
  var serverOK = false;

  /* ---------- 编辑按钮 ---------- */
  function addBtn() {
    var bar = document.querySelector(".topbar");
    if (!bar || document.getElementById("editToggle")) return;
    var btn = document.createElement("button");
    btn.id = "editToggle";
    btn.className = "lang-toggle edit-toggle";
    btn.title = "编辑模式 (Ctrl+E)";
    btn.innerHTML = "<span style=\"font-weight:700\">&#9998;</span> 编辑";
    var langBtn = document.getElementById("langToggle");
    const dock = document.getElementById("toolDock");
    dock ? dock.appendChild(btn) : bar.appendChild(btn);
    btn.addEventListener("click", toggleEdit);
  }

  /* ---------- 进入/退出编辑模式 ---------- */
  function toggleEdit() {
    editMode = !editMode;
    document.body.classList.toggle("edit-mode", editMode);
    var btn = document.getElementById("editToggle");
    btn.classList.toggle("editing", editMode);
    var targets = collectTargets();
    targets.forEach(function (el) {
      if (editMode) {
        el.setAttribute("contenteditable", "true");
        el.setAttribute("spellcheck", "false");
      } else {
        el.removeAttribute("contenteditable");
        el.blur();
      }
    });
    toast(editMode ? "编辑模式：直接点击文字修改，改完点「保存」" : "编辑模式已关闭");
    if (!editMode) buildPanel();
    else buildPanel();
  }

  /* ---------- 可编辑元素收集 ---------- */
  function collectTargets() {
    var sel = "[data-zh], .tbl td, .tbl th, .fact-num, .stat-label, .img-cap, .wlab, .ochip, .cval";
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }
  function pageOf(el) {
    var s = el.closest(".slide");
    return s ? parseInt(s.dataset.page || "0", 10) : 0;
  }

  /* ---------- 记录改动 ---------- */
  function record(el, old, neu) {
    if (!neu || neu === old) return;
    var attr = el.hasAttribute("data-zh")
      ? (document.documentElement.lang === "en" ? "en" : "zh")
      : "plain";
    changes.push({ page: pageOf(el), attr: attr, old: old, new: neu, t: Date.now() });
    saveLocal();
    refreshPanel();
  }
  function saveLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(changes)); } catch (e) {}
  }

  /* ---------- 应用历史改动 ---------- */
  function applyChange(c) {
    var scope = c.page ? document.querySelector('.slide[data-page="' + c.page + '"]') : document;
    if (!scope) return false;
    if (c.attr === "zh" || c.attr === "en") {
      var sel = c.attr === "zh" ? "[data-zh]" : "[data-en]";
      var hits = Array.prototype.slice.call(scope.querySelectorAll(sel)).filter(function (el) {
        return (c.attr === "zh" ? el.dataset.zh : el.dataset.en) === c.old;
      });
      if (!hits.length) return false;
      hits.forEach(function (el) {
        if (c.attr === "zh") el.dataset.zh = c.new; else el.dataset.en = c.new;
        if (document.documentElement.lang === c.attr) el.textContent = c.new;
      });
      return true;
    }
    // plain：按整段文本匹配（td / 标签 / 数值等）
    var hit = Array.prototype.slice.call(scope.querySelectorAll(".tbl td, .tbl th, .fact-num, .stat-label, .img-cap, .wlab, .ochip, .cval"))
      .some(function (el) {
        if (el.textContent === c.old) { el.textContent = c.new; return true; }
        return false;
      });
    return hit;
  }

  function applyAll(list) {
    var ok = 0;
    list.forEach(function (c) { if (applyChange(c)) ok++; });
    return ok;
  }

  /* ---------- 保存面板 ---------- */
  var panel = null;
  function buildPanel() {
    if (panel) panel.remove();
    panel = document.createElement("div");
    panel.id = "editPanel";
    panel.innerHTML =
      '<div class="ep-head">✎ 编辑模式 <span id="epStatus" class="ep-status"></span></div>' +
      '<div id="epList" class="ep-list"></div>' +
      '<div class="ep-actions">' +
      '<button id="epSave" class="ep-btn ep-primary">保存并同步 (' + changes.length + ")</button>" +
      '<button id="epUndo" class="ep-btn">撤销上一处</button>' +
      '<button id="epClose" class="ep-btn">退出编辑</button>' +
      "</div>";
    document.body.appendChild(panel);

    document.getElementById("epSave").addEventListener("click", function () {
      var payload = { ts: new Date().toISOString(), changes: changes };
      // 1) 本地兜底
      saveLocal();
      // 2) 同步服务器
      fetch(API + "/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          serverOK = true;
          toast("已同步到服务器 ✓（共 " + d.total + " 处改动，AI 已可读取）");
          setStatus(true, d.total);
        })
        .catch(function () {
          serverOK = false;
          setStatus(false);
          toast("同步服务器未连接 — 改动已保存在本地，请用「导出」或直接告诉我");
          downloadJSON();
        });
    });
    document.getElementById("epUndo").addEventListener("click", function () {
      changes.pop();
      saveLocal(); refreshPanel();
      toast("已撤销最后一处（刷新页面恢复原文）");
    });
    document.getElementById("epClose").addEventListener("click", function () {
      if (editMode) toggleEdit();
    });

    if (changes.length) setStatus(serverOK, changes.length);
    refreshPanel();
  }

  function refreshPanel() {
    var list = document.getElementById("epList");
    if (!list) return;
    var saveBtn = document.getElementById("epSave");
    if (saveBtn) saveBtn.textContent = "保存并同步 (" + changes.length + ")";
    list.innerHTML = changes.length
      ? changes.map(function (c, i) {
          var t = c.new.length > 24 ? c.new.slice(0, 24) + "…" : c.new;
          return '<div class="ep-item">P' + c.page + " → " + esc(t) + "</div>";
        }).join("")
      : '<div class="ep-item ep-empty">还没有改动 — 直接点击页面上的文字编辑</div>';
  }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }

  function setStatus(ok, total) {
    var el = document.getElementById("epStatus");
    if (el) el.innerHTML = ok
      ? '<i class="ok"></i>服务器已连接' + (total !== undefined ? " · " + total + " 处" : "")
      : '<i class="bad"></i>服务器未连接';
  }

  function downloadJSON() {
    try {
      var blob = new Blob([JSON.stringify({ ts: new Date().toISOString(), changes: changes }, null, 1)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "xd2027-edits.json";
      a.click();
    } catch (e) {}
  }

  /* ---------- toast ---------- */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "editToast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 3200);
  }

  /* ---------- 编辑事件捕获 ---------- */
  document.addEventListener("focusin", function (e) {
    var el = e.target;
    if (!editMode || !el.hasAttribute || !el.hasAttribute("contenteditable")) return;
    el.setAttribute("data-orig", el.textContent);
  }, true);

  document.addEventListener("focusout", function (e) {
    var el = e.target;
    if (!editMode || !el.hasAttribute || !el.hasAttribute("contenteditable")) return;
    var orig = el.getAttribute("data-orig");
    var now = el.textContent;
    if (orig !== null && orig !== now) record(el, orig, now);
  }, true);

  /* 阻止编辑模式下的翻页快捷键干扰输入 */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && editMode && document.activeElement) document.activeElement.blur();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
      e.preventDefault();
      toggleEdit();
    }
  });

  /* ---------- 启动：拉历史改动 ---------- */
  function boot() {
    addBtn();
    fetch(API + "/api/changes", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        serverOK = true;
        var n = applyAll(d.changes || []);
        if (n) toast("已应用 " + n + " 处历史编辑（来自同步服务器）");
      })
      .catch(function () { serverOK = false; });
  }
  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
