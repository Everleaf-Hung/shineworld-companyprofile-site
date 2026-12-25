/* ============================================================
 * 炫德2027演示稿 · 背景关键词拖动模式（P45 核心优势）
 *  「✥ 拖动」按钮（工具坞）或按 Ctrl+D 进入：鼠标拖动 .hbg 关键词
 *  拖完点「保存位置」→ POST 到本地同步服务器 127.0.0.1:8765/api/pos
 *  页面加载时自动 GET /api/pos 应用已保存的位置
 * ============================================================ */
(function () {
  "use strict";
  var API = "http://127.0.0.1:8765";
  var dragMode = false;
  var btn = null, saveBtn = null;
  var SEL = ".hub-bg .hbg";

  function toast(msg) {
    var t = document.createElement("div");
    t.style.cssText = "position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:99999;background:#1a2f8a;color:#fff;padding:8px 18px;border-radius:20px;font-size:13px;letter-spacing:0.05em;box-shadow:0 6px 20px rgba(26,47,138,0.3);transition:opacity .3s";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.style.opacity = "0"; }, 2200);
    setTimeout(function () { t.remove(); }, 2600);
  }

  function addBtns() {
    var dock = document.getElementById("toolDock");
    if (!dock || document.getElementById("dragToggle")) return;
    btn = document.createElement("button");
    btn.id = "dragToggle";
    btn.className = "lang-toggle edit-toggle";
    btn.title = "拖动模式 (Ctrl+D)";
    btn.innerHTML = "<span style=\"font-weight:700\">&#10010;</span> 拖动";
    dock.appendChild(btn);
    btn.addEventListener("click", toggleDrag);
    saveBtn = document.createElement("button");
    saveBtn.id = "dragSave";
    saveBtn.className = "lang-toggle edit-toggle";
    saveBtn.style.display = "none";
    saveBtn.innerHTML = "<span style=\"font-weight:700\">&#10003;</span> 保存位置";
    dock.appendChild(saveBtn);
    saveBtn.addEventListener("click", savePos);
  }

  function toggleDrag() {
    dragMode = !dragMode;
    document.body.classList.toggle("drag-mode", dragMode);
    btn.classList.toggle("editing", dragMode);
    saveBtn.style.display = dragMode ? "" : "none";
    var els = document.querySelectorAll(SEL);
    els.forEach(function (el) {
      if (dragMode) {
        el.style.pointerEvents = "auto";
        el.style.cursor = "move";
        el.style.userSelect = "none";
      } else {
        el.style.pointerEvents = "";
        el.style.cursor = "";
      }
    });
    toast(dragMode ? "拖动模式：按住关键词拖到想要的位置，改完点「保存位置」" : "拖动模式已关闭");
  }

  /* ---------- 拖动实现 ---------- */
  var dragging = null; // { el, dx, dy }
  function onDown(e) {
    if (!dragMode) return;
    var el = e.target.closest(SEL);
    if (!el) return;
    e.preventDefault();
    var box = el.parentElement.getBoundingClientRect();
    var r = el.getBoundingClientRect();
    dragging = { el: el, dx: e.clientX - r.left, dy: e.clientY - r.top, w: el.offsetWidth, box: box };
    el.style.transform = "translateX(-50%)";  // 中心点定位：中英文都保持水平居中
    el.style.zIndex = "5";
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }
  function onMove(e) {
    if (!dragging) return;
    var xl = e.clientX - dragging.dx - dragging.box.left;
    var y = e.clientY - dragging.dy - dragging.box.top;
    // left 记录的是元素中心点，配合 translateX(-50%) 使用
    dragging.el.style.left = Math.round(xl + dragging.w / 2) + "px";
    dragging.el.style.top = Math.round(y) + "px";
  }
  function onUp() {
    if (dragging) dragging.el.style.zIndex = "";
    dragging = null;
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  }
  document.addEventListener("mousedown", onDown);

  /* ---------- 保存 / 加载 ---------- */
  function collect() {
    var out = {};
    document.querySelectorAll(SEL).forEach(function (el) {
      var cls = (el.className.match(/h-[a-z]{2}\b/) || [""])[0];
      if (!cls) return;
      out[cls] = { left: el.style.left || "", top: el.style.top || "" };
    });
    return out;
  }
  function apply(pos) {
    document.querySelectorAll(SEL).forEach(function (el) {
      var cls = (el.className.match(/h-[a-z]{2}\b/) || [""])[0];
      var p = cls && pos[cls];
      if (p && p.left && p.top) {
        el.style.left = p.left;
        el.style.top = p.top;
        el.style.transform = "translateX(-50%)";
        el.style.right = "auto";
        el.style.bottom = "auto";
      }
    });
  }
  function savePos() {
    var payload = { positions: collect(), ts: new Date().toISOString() };
    fetch(API + "/api/pos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (j) {
      toast(j.ok ? "位置已保存，可以告诉 AI 固化到样式里" : "保存失败：" + (j.error || ""));
    }).catch(function () {
      try { localStorage.setItem("xd2027_pos", JSON.stringify(payload.positions)); } catch (e) {}
      toast("服务器未启动，位置已暂存本机（刷新不丢）");
    });
  }
  fetch(API + "/api/pos").then(function (r) { return r.json(); })
    .then(function (j) { if (j && j.positions) apply(j.positions); })
    .catch(function () {
      try { var s = localStorage.getItem("xd2027_pos"); if (s) apply(JSON.parse(s)); } catch (e) {}
    });

  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey && (e.key === "d" || e.key === "D")) { e.preventDefault(); toggleDrag(); }
  });

  function init() { addBtns(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
