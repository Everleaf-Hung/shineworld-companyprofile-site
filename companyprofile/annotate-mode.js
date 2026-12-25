/* ============================================================
 * 炫德2027演示稿 · 圈选标注模式（反馈工具）
 *  📌 按钮（右上角）或按 Ctrl+M 进入：点击页面任意位置落红色编号点，
 *     右侧面板给每个点写意见（不是改文字，是提需求）
 *  提交：POST 到本地同步服务器（127.0.0.1:8765/api/feedback）
 *        落盘 edits/feedback.json，AI 直接读取
 *  兜底：localStorage 存草稿；服务器不通时可导出 JSON
 *  翻页不受影响：每一页都可以标注，点位按页记录
 * ============================================================ */
(function () {
  "use strict";
  var API = "http://127.0.0.1:8765";
  var LS_KEY = "xd2027_pins";
  var pins = [];            // { id, page, x, y, text, submitted }
  var seq = 0;
  var annotMode = false;
  var serverOK = false;
  var lastSubmitCount = 0;

  try {
    var saved = JSON.parse(localStorage.getItem(LS_KEY) || "null");
    if (saved && saved.pins) { pins = saved.pins; seq = saved.seq || pins.length; }
  } catch (e) {}

  function saveLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ pins: pins, seq: seq })); } catch (e) {}
  }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }

  /* ---------- 按钮 ---------- */
  function addBtn() {
    var bar = document.querySelector(".topbar");
    if (!bar || document.getElementById("annotToggle")) return;
    var btn = document.createElement("button");
    btn.id = "annotToggle";
    btn.className = "lang-toggle edit-toggle";
    btn.title = "标注模式：圈出问题并写意见 (Ctrl+M)";
    btn.innerHTML = "<span style=\"font-weight:700\">&#128204;</span> 标注";
    var editBtn = document.getElementById("editToggle");
    const dock = document.getElementById("toolDock");
    dock ? dock.appendChild(btn) : bar.appendChild(btn);
    btn.addEventListener("click", toggleAnnot);
  }

  /* ---------- 进入/退出 ---------- */
  function toggleAnnot() {
    annotMode = !annotMode;
    document.body.classList.toggle("annot-mode", annotMode);
    var btn = document.getElementById("annotToggle");
    btn.classList.toggle("editing", annotMode);
    if (annotMode) {
      buildPanel();
      render();
      toast("标注模式：点击页面任意位置落点，右侧写意见；箭头键可翻页继续标");
    } else {
      if (panel) panel.remove();
      clearPins();
      toast("标注模式已关闭");
    }
  }

  /* ---------- 落点 ---------- */
  function activeSlide() { return document.querySelector(".slide.active"); }

  document.addEventListener("click", function (e) {
    if (!annotMode) return;
    // 点在已有圆点上 → 删除（由 pin 自己的 handler 处理）
    if (e.target.classList && e.target.classList.contains("annot-pin")) return;
    // 按钮、输入框、logo 不落点
    if (e.target.closest("button, input, textarea, a, #brandLogo, .topbar, .nav-btn, #annotPanel")) return;
    var slide = activeSlide();
    if (!slide || !slide.contains(e.target)) return;
    var r = slide.getBoundingClientRect();
    var x = +(((e.clientX - r.left) / r.width) * 100).toFixed(1);
    var y = +(((e.clientY - r.top) / r.height) * 100).toFixed(1);
    var pageNo = parseInt(slide.dataset.page || "1", 10);
    pins.push({ id: ++seq, page: pageNo, x: x, y: y, text: "", submitted: false, ts: new Date().toISOString() });
    saveLocal();
    render();
    // 自动聚焦最新一条的输入框
    var inputs = document.querySelectorAll("#apList input");
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  function curPage() {
    var s = activeSlide();
    return s ? parseInt(s.dataset.page || "1", 10) : 1;
  }

  function render() {
    clearPins();
    var slide = activeSlide();
    if (!slide) return;
    var pg = curPage();
    pins.forEach(function (p, i) {
      if (p.page !== pg) return;
      var el = document.createElement("div");
      el.className = "annot-pin" + (p.submitted ? " sent" : "");
      el.textContent = i + 1;
      el.style.left = p.x + "%";
      el.style.top = p.y + "%";
      el.title = "点击删除这个点";
      el.addEventListener("click", function (ev) {
        ev.stopPropagation();
        pins = pins.filter(function (o) { return o !== p; });
        saveLocal(); render();
      });
      slide.appendChild(el);
    });
    refreshList();
  }
  function clearPins() {
    document.querySelectorAll(".annot-pin").forEach(function (p) { p.remove(); });
  }

  /* 翻页时重画当前页的点 */
  document.addEventListener("pagechange", function () {
    if (annotMode) render();
  });

  /* ---------- 面板 ---------- */
  var panel = null;
  function buildPanel() {
    if (panel) panel.remove();
    panel = document.createElement("div");
    panel.id = "annotPanel";
    panel.innerHTML =
      '<div class="ep-head">&#128204; 标注反馈 <span id="apStatus" class="ep-status"></span></div>' +
      '<div id="apList" class="ep-list ap-list"></div>' +
      '<div class="ep-actions">' +
      '<button id="apSubmit" class="ep-btn ep-primary">提交给AI (' + unsubmitted() + ")</button>" +
      '<button id="apClose" class="ep-btn">退出标注</button>' +
      "</div>" +
      '<div class="ap-hint">服务器未连接时点提交会自动导出文件，发我即可</div>';
    document.body.appendChild(panel);

    document.getElementById("apSubmit").addEventListener("click", submit);
    document.getElementById("apClose").addEventListener("click", function () {
      if (annotMode) toggleAnnot();
    });
    refreshList();
  }

  function unsubmitted() {
    return pins.filter(function (p) { return !p.submitted; }).length;
  }

  function refreshList() {
    var list = document.getElementById("apList");
    if (!list) return;
    var sub = document.getElementById("apSubmit");
    if (sub) sub.textContent = "提交给AI (" + unsubmitted() + ")";
    if (!pins.length) {
      list.innerHTML = '<div class="ep-item ep-empty">还没标注 — 点击幻灯片任意位置落点</div>';
      return;
    }
    list.innerHTML = "";
    pins.forEach(function (p, i) {
      var div = document.createElement("div");
      div.className = "ep-item ap-item";
      div.innerHTML =
        '<span class="ap-no">' + (i + 1) + ".</span> 第" + p.page + "页" +
        ' <span class="ap-loc">(' + p.x + '%, ' + p.y + '%)</span>' +
        (p.submitted ? ' <span class="ap-sent">已提交✓</span>' : "") +
        '<input placeholder="这里有什么问题？想怎么改？" value="' + esc(p.text) + '">';
      var inp = div.querySelector("input");
      inp.addEventListener("input", function () { p.text = inp.value; saveLocal(); });
      div.querySelector(".ap-no").addEventListener("click", function () {
        // 点编号 → 跳到那一页看点位
        if (p.page !== curPage()) {
          var evt = new CustomEvent("annotgoto", { detail: { page: p.page } });
          document.dispatchEvent(evt);
        }
      });
      list.appendChild(div);
    });
  }

  /* 点编号跳页（由 main.js 监听实现，这里也兜底直接翻） */
  document.addEventListener("annotgoto", function (e) {
    var target = e.detail.page - 1;
    // main.go 不是公开的，模拟方向键不可靠；用nb-tab机制不可行 → 派发给 next/prev 不现实
    // 直接调用 main.js 暴露的 window.xdGo（见 main.js 补丁）
    if (typeof window.xdGo === "function") window.xdGo(target);
  });

  /* ---------- 提交 ---------- */
  function submit() {
    if (!pins.length) { toast("还没有标注，先在页面上点击落点"); return; }
    var payload = { ts: new Date().toISOString(), pins: pins };
    saveLocal();
    fetch(API + "/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        serverOK = true;
        pins.forEach(function (p) { p.submitted = true; });
        lastSubmitCount = d.total;
        saveLocal(); render();
        toast("已提交 ✓ 服务器共 " + d.total + " 条反馈，AI 已可读取");
        setStatus(true, d.total);
      })
      .catch(function () {
        serverOK = false;
        setStatus(false);
        toast("同步服务器未连接 — 已导出反馈文件，请发给AI");
        downloadJSON();
      });
  }

  function setStatus(ok, total) {
    var el = document.getElementById("apStatus");
    if (el) el.innerHTML = ok
      ? '<i class="ok"></i>已连接' + (total !== undefined ? " · " + total + " 条" : "")
      : '<i class="bad"></i>未连接';
  }

  function downloadJSON() {
    try {
      var lines = pins.map(function (p, i) {
        return (i + 1) + ". 第" + p.page + "页 (" + p.x + "%, " + p.y + "%): " + (p.text || "(未填写)");
      });
      var blob = new Blob(["【炫德2027 标注反馈清单】\n" + lines.join("\n")], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "xd2027-feedback.txt";
      a.click();
    } catch (e) {}
  }

  /* ---------- toast（复用编辑模式的） ---------- */
  function toast(msg) {
    var el = document.getElementById("editToast");
    if (!el) { el = document.createElement("div"); el.id = "editToast"; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add("show");
    setTimeout(function () { el.classList.remove("show"); }, 3200);
  }

  /* ---------- 快捷键 ---------- */
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "m") {
      e.preventDefault();
      toggleAnnot();
    }
  });

  /* ---------- 启动 ---------- */
  function boot() {
    addBtn();
    // 与服务器对账（防止已处理的标注被 localStorage 复活）：
    //  · 服务器里还存在的 id  → 本地标记为已提交
    //  · 本地已提交但服务器已没有 → AI 已处理并清空，本地自动删除
    //  · 本地未提交的草稿 → 保留，等用户继续写/提交
    fetch(API + "/api/feedback", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        serverOK = true;
        var ids = {};
        (d.feedback || []).forEach(function (p) { ids[p.id] = true; });
        var total = (d.feedback || []).length;
        if (total) setStatus(true, total);
        var before = pins.length;
        pins = pins.filter(function (p) {
          if (ids[p.id]) { p.submitted = true; return true; }
          return !p.submitted;   // 已提交且服务器没有 → 删
        });
        if (pins.length !== before) { saveLocal(); if (annotMode) render(); }
      })
      .catch(function () { serverOK = false; });
  }
  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
