/* 炫德 2027 HTML 演示稿 · 样板交互 */
(function () {
  "use strict";
  /* 版本指纹：浏览器控制台输入 XD_VER 可确认当前加载的构建 */
  window.XD_VER = "main v57 / styles v104 / i18n v17";

  /* ---------- 翻页 ---------- */
  const slides = Array.from(document.querySelectorAll(".slide"));
  const curEl = document.getElementById("cur");
  const progressBar = document.getElementById("progressBar");
  const logoImg = document.getElementById("brandLogo");
  let page = 0;
  let scrollMode = false;

  /* 统一的页面状态应用（两种模式共用） */
  function applyPage(i) {
    page = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, idx) => s.classList.toggle("active", idx === page));
    curEl.textContent = page + 1;
    progressBar.style.width = ((page + 1) / slides.length * 100).toFixed(1) + "%";
    // 浅色内容页时切换骨架配色 + 换深色 logo（白 logo 在浅底上隐形）
    const isLight = slides[page].classList.contains("slide-content");
    document.body.classList.toggle("light-frame", isLight);
    // 反馈#144：P19 渲染图页顶部是黑色摄影棚背板——顶栏品牌/导航翻浅色、换白 logo
    const isP19 = slides[page].classList.contains("p19bg");
    document.body.classList.toggle("p19-top", isP19);
    // 反馈#151：第47页黑夜模式的顶栏翻色由 interact.js 昼夜循环接管；离开该页时必须清除，
    // 否则深夜状态下翻走，p47-night 会残留在 body 上，把后续浅色页的顶栏也翻成白色
    if (page + 1 !== 47) document.body.classList.remove("p47-night");
    logoImg.src = (isLight && !isP19) ? "assets/炫德原logo.png" : "assets/炫德白logo.png";
    navActive(page + 1);
    document.dispatchEvent(new CustomEvent("pagechange", { detail: { page: page + 1 } }));
    // 重放入场动画：移除后强制 reflow 再加回
    const active = slides[page];
    active.querySelectorAll(".anim").forEach((el) => {
      el.style.animation = "none";
      void el.offsetWidth;
      el.style.animation = "";
    });
    countUp(active);
    checkMobileOverflow();
    setTimeout(checkMobileOverflow, 600);   // 懒加载图片/字体就位后复测
    // 反馈：load 时隐藏的 slide 测不了尺寸（offsetParent 为 null 被跳过），
    // 切到该页后必须补跑自适应，否则阿语等长文本页不缩放、内容溢出贴底
    setTimeout(fitAll, 650);
    setTimeout(fitAll, 1300);
  }

  /* ---------- 手机版溢出兜底：内容被挡住的页允许手动滑动（反馈：逐页检查中英文） ---------- */
  function checkMobileOverflow() {
    if (window.innerWidth > 760) {
      slides.forEach((s) => s.classList.remove("ovf-y", "ovf-x"));
      return;
    }
    slides.forEach((s) => {
      const body = s.querySelector(".content-body") || s.querySelector(".dark-body") ||
                   s.querySelector(".stmt-inner") || s.querySelector(".chapter-inner") || s;
      // 内容容器自身溢出，或把 body 撑得超出 slide（flex min-height:auto 场景）都算被挡
      const y = body.scrollHeight - body.clientHeight > 8 || body.scrollHeight > s.clientHeight + 8;
      const x = body.scrollWidth - body.clientWidth > 8 || body.scrollWidth > s.clientWidth + 8;
      s.classList.toggle("ovf-y", y);
      s.classList.toggle("ovf-x", x);
    });
  }
  window.addEventListener("resize", checkMobileOverflow);
  window.addEventListener("load", checkMobileOverflow);
  document.addEventListener("langchange", () => setTimeout(checkMobileOverflow, 60));

  function go(i) {
    const next = Math.max(0, Math.min(slides.length - 1, i));
    if (scrollMode) {
      slides[next].scrollIntoView({ behavior: "smooth", block: "start" });
    }
    applyPage(next);
  }

  /* ---------- 浏览模式（网页式纵向滚动） ---------- */
  /* 模式按钮文字随语言切换（反馈：英文版下「浏览/演示」也要变英文） */
  function renderModeBtn() {
    const btn = document.getElementById("scrollToggle");
    if (!btn) return;
    const ui = (k, zh, en) => window.__i18nUI(k, zh, en);
    if (scrollMode) {
      btn.innerHTML = '<span style="font-weight:700">&#8801;</span> ' + ui("__ui_show", "演示", "Show");
      btn.title = ui("__ui_title_show", "切回翻页演示模式", "Back to slideshow mode");
    } else {
      btn.innerHTML = '<span style="font-weight:700">&#8801;</span> ' + ui("__ui_browse", "浏览", "Browse");
      btn.title = ui("__ui_title_browse", "切换为网页滚动浏览", "Switch to web scrolling view");
    }
  }
  document.addEventListener("langchange", renderModeBtn);

  /* 滚动模式下：按「哪一页盖住视口中心」判定当前页（页高不一定是整屏） */
  function pageAtViewport() {
    const mid = window.scrollY + window.innerHeight * 0.5;
    let best = 0, bestDist = Infinity;
    slides.forEach((s, i) => {
      const d = Math.abs(s.offsetTop + s.offsetHeight / 2 - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  }

  function toggleScrollMode() {
    if (!scrollMode) {
      // 进入浏览模式
      scrollMode = true;
      document.documentElement.classList.add("scroll-mode");
      const btn = document.getElementById("scrollToggle");
      if (btn) {
        btn.classList.add("editing");
        renderModeBtn();
      }
      slides[page].scrollIntoView({ behavior: "auto", block: "start" });
    } else {
      // 退回演示模式：必须在移除 scroll-mode 前算页码（否则 slide 全变 absolute、offsetTop 失效）
      const idx = pageAtViewport();
      scrollMode = false;
      document.documentElement.classList.remove("scroll-mode");
      const btn = document.getElementById("scrollToggle");
      if (btn) {
        btn.classList.remove("editing");
        renderModeBtn();
      }
      window.scrollTo(0, 0);
      applyPage(idx);
    }
  }

  // 滚动时同步当前页（驱动 pagechange 懒加载 / 进度条 / 动画重放）
  let scrollTick = null;
  document.addEventListener("scroll", () => {
    if (!scrollMode || scrollTick) return;
    scrollTick = requestAnimationFrame(() => {
      scrollTick = null;
      const idx = pageAtViewport();
      if (idx !== page) applyPage(idx);
    });
  }, { passive: true });

  function addScrollBtn() {
    const bar = document.querySelector(".topbar");
    if (!bar || document.getElementById("scrollToggle")) return;
    const btn = document.createElement("button");
    btn.id = "scrollToggle";
    btn.className = "lang-toggle edit-toggle";
    btn.title = "切换为网页滚动浏览";
    const langBtn = document.getElementById("langToggle");
    const lw = document.getElementById("langWrap");
    lw ? lw.before(btn) : bar.appendChild(btn);
    renderModeBtn(); // 插入DOM后再渲染文字（函数内部按id查找）
    btn.addEventListener("click", toggleScrollMode);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addScrollBtn);
  else addScrollBtn();

  document.getElementById("next").addEventListener("click", () => go(page + 1));
  document.getElementById("prev").addEventListener("click", () => go(page - 1));

  /* ---------- 点 logo 回第一页 ---------- */
  if (logoImg) {
    logoImg.style.cursor = "pointer";
    logoImg.title = "回到封面";
    logoImg.addEventListener("click", () => go(0));
  }
  /* 供标注面板跳页用 */
  window.xdGo = function (i) { go(i); };
  document.addEventListener("keydown", (e) => {
    if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(page + 1); }
    if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); go(page - 1); }
  });

  /* ---------- 年份自动化（反馈#64：系统年份-2004，随日期自动更新） ---------- */
  function applySince() {
    const yrs = new Date().getFullYear() - 2004;
    document.querySelectorAll("[data-since]").forEach((el) => {
      if (el.hasAttribute("data-target")) el.dataset.target = String(yrs);  // 数字滚动型
      else el.textContent = String(yrs);                                     // 纯文本型
    });
  }
  applySince();

  /* ---------- 数字滚动（easeOutCubic，只跑一次/页） ---------- */
  const counted = new WeakSet();
  function countUp(slide) {
    slide.querySelectorAll("[data-target]").forEach((el, i) => {
      if (counted.has(el)) return;
      counted.add(el);
      const target = parseFloat(el.dataset.target);
      const decimals = parseInt(el.dataset.decimals || "0", 10);
      const dur = 1500 + i * 80;
      const start = performance.now() + 480 + i * 90;
      function tick(now) {
        const t = Math.max(0, Math.min(1, (now - start) / dur));
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = (target * eased).toFixed(decimals);
        if (t < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  /* ---------- 多语言切换（21 种语言，菜单按名称发音拉丁转写 A-Z 排序） ----------
     旗帜：assets/flags/lang/ 下真实国旗/区旗 SVG（flagcdn，含香港区旗 hk），不再用手绘精灵图 */
  const LANGS = [
    { c: "ar", name: "العربية",       flag: "sa",  dir: "rtl", bcp: "ar" },
    { c: "id", name: "Bahasa Indonesia", flag: "id", bcp: "id" },
    { c: "ms", name: "Bahasa Melayu",    flag: "my", bcp: "ms" },
    { c: "bn", name: "বাংলা",         flag: "bd",  bcp: "bn" },
    { c: "de", name: "Deutsch",          flag: "de",  bcp: "de" },
    { c: "en", name: "English",          flag: "gb",  bcp: "en" },
    { c: "es", name: "Español",          flag: "es",  bcp: "es" },
    { c: "fr", name: "Français",         flag: "fr",  bcp: "fr" },
    { c: "tc", name: "繁體中文",        flag: "hk",  bcp: "zh-Hant" },
    { c: "ko", name: "한국어",         flag: "kr",  bcp: "ko" },
    { c: "hi", name: "हिन्दी",          flag: "in",  bcp: "hi" },
    { c: "it", name: "Italiano",         flag: "it",  bcp: "it" },
    { c: "zh", name: "简体中文",        flag: "cn",  bcp: "zh-Hans" },
    { c: "km", name: "ខ្មែរ",           flag: "kh",  bcp: "km" },
    { c: "ja", name: "日本語",          flag: "jp",  bcp: "ja" },
    { c: "pt", name: "Português",        flag: "pt",  bcp: "pt" },
    { c: "ru", name: "Русский",          flag: "ru",  bcp: "ru" },
    { c: "th", name: "ไทย",             flag: "th",  bcp: "th" },
    { c: "vi", name: "Tiếng Việt",       flag: "vn",  bcp: "vi" },
    { c: "tr", name: "Türkçe",           flag: "tr",  bcp: "tr" },
    { c: "ur", name: "اردو",            flag: "pk",  dir: "rtl", bcp: "ur" },
  ];
  const langMeta = (c) => LANGS.find((x) => x.c === c) || LANGS.find((x) => x.c === "zh");
  window.LANGS = LANGS;
  // 拉丁字母语言：封面/末页大标题与英文版同为 Doto 点阵（用户反馈：印尼语等封面字体要与英文版一致）
  const LATIN_DOTO = new Set(["en", "fr", "id", "ms", "de", "es", "it", "pt", "vi", "tr"]);
  window.I18N = {};                     // code -> { key: 译文 }
  window.curLang = () => lang;
  // 翻译键 = 中文原文 + \u0001 + 英文（extract.py 同规则；冲突键天然区分语境）
  const I18N_KEY = (zh, en) => zh + "\u0001" + en;
  window.I18N_KEY = I18N_KEY;
  // 给任意 [data-zh] 元素按当前语言套译文（interact.js 动态创建的元素也走这里）
  // RTL 语言下把文本中的拉丁/数字连续段包进 <bdi dir="ltr">，防止被视觉重排
  // （用户反馈：阿拉伯语标题里 "Shineworld -1"、DHAC400、电话邮箱、公司名尾句点被镜像/重排）
  const RTL_LANGS = new Set(["ar", "ur"]);
  function bidiIsolate(html) {
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    // 先尝试匹配成对括号包裹的拉丁段（如 "(busbar)"），整对括号一起隔离；
    // 否则退回普通拉丁段。修复：前括号留在外面被 RTL 镜像成 ")"，视觉上出现 "(busbar))" 双括号
    const RUN = /\([A-Za-z0-9\u00C0-\u024F][A-Za-z0-9\u00C0-\u024F\s.,+&\/#%'"°²³·-]*\)|[A-Za-z0-9\u00C0-\u024F](?:[A-Za-z0-9\u00C0-\u024F\s.,+&\/#%'"°²³·-]*[A-Za-z0-9\u00C0-\u024F%.,])?/g;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const v = n.nodeValue;
          if (!v || !/[A-Za-z0-9\u00C0-\u024F]/.test(v)) return;
          const frag = document.createDocumentFragment();
          let last = 0, m;
          RUN.lastIndex = 0;
          while ((m = RUN.exec(v))) {
            if (m.index > last) frag.appendChild(document.createTextNode(v.slice(last, m.index)));
            const b = document.createElement("bdi");
            b.dir = "ltr";
            b.textContent = m[0];
            frag.appendChild(b);
            last = m.index + m[0].length;
          }
          if (last < v.length) frag.appendChild(document.createTextNode(v.slice(last)));
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "SCRIPT" && n.tagName !== "STYLE") {
          walk(n);
        }
      });
    };
    walk(tpl.content);
    return tpl.innerHTML;
  }
  function applyToEl(el) {
    const zh = el.dataset.zh;
    if (zh === undefined) return;
    const en = el.dataset.en !== undefined ? el.dataset.en : zh;
    let t;
    if (lang === "zh") t = zh;
    else {
      const dict = window.I18N[lang];
      t = dict ? dict[I18N_KEY(zh, en)] : undefined;
      if (t === undefined || t === null) t = en;   // 缺失回退英文
    }
    const yrs = new Date().getFullYear() - 2004;   // {Y} = 年份-2004（随日期自动更新）
    let html = String(t).replace(/\{Y\}/g, String(yrs));
    if (RTL_LANGS.has(lang)) html = bidiIsolate(html);
    el.innerHTML = html;
  }
  window.__applyI18nToElement = applyToEl;
  // 纯文本取词（给 textContent 场景：地球国家标注 / 组织架构标签）
  window.__i18nText = (zh, en) => {
    if (lang === "zh") return zh;
    const dict = window.I18N[lang];
    const t = dict ? dict[I18N_KEY(zh, en)] : undefined;
    if (t !== undefined && t !== null) return String(t).replace(/\{Y\}/g, String(new Date().getFullYear() - 2004));
    return en;                                    // 其余语言缺失回退英文
  };
  // UI 字符串（模式按钮等）：i18n 文件中以 __ui_* 键提供
  window.__i18nUI = (key, zh, en) => {
    const d = window.I18N[lang];
    if (d && d[key]) return d[key];
    return lang === "zh" ? zh : en;
  };

  const langBtn = document.getElementById("langToggle");
  let lang = "zh";
  function doApply(l) {
    lang = l;
    const meta = langMeta(l);
    document.documentElement.lang = meta.bcp;
    document.documentElement.dir = meta.dir || "ltr";
    document.body.classList.toggle("rtl-mode", meta.dir === "rtl");
    document.querySelectorAll("[data-zh]").forEach(applyToEl);
    // 拉丁字母语言：封面/末页大标题切换为 Doto 点阵（与英文版一致）；俄/阿拉伯等保持各自字体
    const coverTitle = document.getElementById("coverTitle");
    if (coverTitle) coverTitle.classList.toggle("en-mode", LATIN_DOTO.has(l));
    const endTitle = document.getElementById("endTitle");
    if (endTitle) endTitle.classList.toggle("en-mode", LATIN_DOTO.has(l));
    // 顶栏当前语言回显 + 菜单选中态
    const cur = document.getElementById("langCur");
    if (cur) cur.textContent = meta.name;
    document.querySelectorAll(".lang-item").forEach((o) =>
      o.classList.toggle("active", o.dataset.l === l)
    );
    try { localStorage.setItem("xdLang", l); } catch (e) {}
    document.dispatchEvent(new CustomEvent("langchange", { detail: { lang: l } }));
    setTimeout(checkMobileOverflow, 60);
  }
  // 语言字典按需加载（i18n/<code>.js，本地打包随站点部署）
  function ensureDict(l, cb) {
    if (window.I18N[l] || l === "zh") { cb(); return; }
    const s = document.createElement("script");
    s.src = "i18n/" + l + ".js?v=17";
    s.onload = cb;
    s.onerror = () => { console.warn("[i18n] 加载失败:", l); cb(); };
    document.head.appendChild(s);
  }
  function applyLang(l) { ensureDict(l, () => doApply(l)); }
  // v105 用户要求：默认打开/每次打开都自动是英文（不再读记忆语言；会话内可切换，刷新回英文）
  applyLang("zh");   // 启动先按中文源码归一化（处理 <br> 版式标记 + {Y} 年份令牌）
  applyLang("en");   // 随即切到英文默认语言
  const savedLang = null;  // 已弃用 localStorage 记忆（原逻辑保留结构便于回退）

  /* 语言切换：下拉菜单（按发音转写 A-Z 排序，旗帜 + 原生名） */
  const langMenu = document.getElementById("langMenu");
  const langWrap = document.getElementById("langWrap");
  LANGS.forEach((m) => {
    const b = document.createElement("button");
    b.className = "lang-item";
    b.dataset.l = m.c;
    b.innerHTML =
      '<img class="lang-flag" src="assets/flags/lang/' + m.flag + '.svg" alt="" aria-hidden="true">' +
      '<span class="lang-name">' + m.name + "</span>";
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      langWrap.classList.remove("open");
      if (m.c !== lang) applyLang(m.c);
    });
    langMenu.appendChild(b);
  });
  langBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    langWrap.classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (langWrap.classList.contains("open") && !langWrap.contains(e.target)) {
      langWrap.classList.remove("open");
    }
  });

  /* ---------- 封面底部章节 tab（Ninebot 式） ---------- */
  document.querySelectorAll(".nb-tab[data-goto]").forEach((tab) => {
    tab.addEventListener("click", () => go(parseInt(tab.dataset.goto, 10) - 1));
  });

  /* ---------- 通用导览：目录卡 / 章节chip 等所有 data-goto ---------- */
  document.querySelectorAll("[data-goto]").forEach((el) => {
    if (el.classList.contains("nb-tab")) return; // 已绑定
    el.addEventListener("click", () => go(parseInt(el.dataset.goto, 10) - 1));
    el.style.cursor = "pointer";
  });

  /* ---------- 封面「开始了解」→ 下一页（标注反馈：点击后跳转下一页） ---------- */
  const ctaNext = document.getElementById("ctaNext");
  if (ctaNext) ctaNext.addEventListener("click", () => go(page + 1));

  /* ---------- 全局顶导览高亮（反馈#45/#53：阈值从导览data-goto动态推导，页码重排不再错位） ---------- */
  const xdNav = document.getElementById("xdNav");
  function navBounds() {
    if (!xdNav) return [];
    return [...xdNav.querySelectorAll(".nb-tab")]
      .map((t) => parseInt(t.dataset.goto, 10))
      .sort((a, b) => a - b);
  }
  function navSec(pageNo) {
    let sec = "";
    for (const b of navBounds()) { if (pageNo >= b) sec = String(b); else break; }
    return sec;
  }
  function navActive(pageNo) {
    if (!xdNav) return;
    // 尾页（data-nav="none"）不属于任何章节：导航恢复默认，不加粗不亮点（反馈#96）
    const curSlide = document.querySelector(".slide.active");
    const sec = (curSlide && curSlide.dataset.nav === "none") ? "" : navSec(pageNo);
    xdNav.querySelectorAll(".nb-tab").forEach((t) =>
      t.classList.toggle("active", t.dataset.goto === sec)
    );
  }

  /* ---------- 浏览模式：按住鼠标拖动页面上下滑（反馈#43） ---------- */
  let dragY0 = 0, dragS0 = 0, dragMoved = false, dragOn = false;
  document.addEventListener("mousedown", (e) => {
    if (!scrollMode || e.button !== 0) return;
    if (e.target.closest("button, a, input, textarea, select, [contenteditable], .topbar, .xd-nav, .pager, #annotPanel, #editPanel, .annot-pin")) return;
    dragOn = true; dragMoved = false;
    dragY0 = e.clientY; dragS0 = window.scrollY;
  });
  document.addEventListener("mousemove", (e) => {
    if (!dragOn) return;
    const dy = e.clientY - dragY0;
    if (!dragMoved && Math.abs(dy) < 6) return;
    if (!dragMoved) { dragMoved = true; document.documentElement.classList.add("dragging"); }
    window.scrollTo(0, dragS0 - dy);
  });
  document.addEventListener("mouseup", () => {
    if (!dragOn) return;
    dragOn = false;
    if (dragMoved) {
      document.documentElement.classList.remove("dragging");
      // 拖动结束时吞掉紧跟着的 click，避免误触按钮/标注落点
      const kill = (ev) => { ev.stopPropagation(); ev.preventDefault(); document.removeEventListener("click", kill, true); };
      document.addEventListener("click", kill, true);
      setTimeout(() => document.removeEventListener("click", kill, true), 150);
    }
  });

  /* ---------- P5 时间轴：手动左右拖拽（反馈#56），松手5秒后平滑恢复自动振荡 ---------- */
  const tlScroll = document.querySelector(".tl-scroll");
  if (tlScroll) {
    let tlDown = false, tlSX = 0, tlSL0 = 0, tlResume = null, tlGliding = false;
    const cancelResume = () => {
      clearTimeout(tlResume); tlResume = null;
      tlGliding = false; // glide循环每帧检查该标志，置false即中止
    };
    const scheduleResume = () => {
      clearTimeout(tlResume);
      tlResume = setTimeout(() => {
        const from = tlScroll.scrollLeft;
        if (!from) { tlScroll.classList.remove("manual"); return; }
        const t0 = performance.now(), dur = 900;
        tlGliding = true;
        const step = (t) => {
          if (!tlGliding) return;
          const k = Math.min(1, (t - t0) / dur);
          const e = 0.5 - 0.5 * Math.cos(Math.PI * k); // easeInOut，平滑滑回起点
          tlScroll.scrollLeft = from * (1 - e);
          if (k < 1) requestAnimationFrame(step);
          else { tlGliding = false; tlScroll.classList.remove("manual"); } // 交还CSS振荡，从0%无缝接续
        };
        requestAnimationFrame(step);
      }, 5000);
    };
    tlScroll.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      cancelResume();
      tlDown = true; tlSX = e.clientX;
      const track = tlScroll.querySelector(".timeline");
      if (track && !tlScroll.classList.contains("manual")) {
        const m = new DOMMatrixReadOnly(getComputedStyle(track).transform);
        tlScroll.classList.add("manual");
        // RTL 模式下 Chrome 的 scrollLeft 为负值区间，动画偏移量直接对应 scrollLeft
        const isRtl = document.documentElement.dir === "rtl";
        tlScroll.scrollLeft = isRtl ? Math.min(0, m.m41) : Math.max(0, -m.m41);
      }
      tlSL0 = tlScroll.scrollLeft;
      try { tlScroll.setPointerCapture(e.pointerId); } catch (err) {}
    });
    tlScroll.addEventListener("pointermove", (e) => {
      if (!tlDown) return;
      // RTL 模式 scrollLeft 取负值区间（0 表示最右端），拖拽方向必须翻转，否则赋正值会被钳回 0
      const sign = document.documentElement.dir === "rtl" ? 1 : -1;
      tlScroll.scrollLeft = tlSL0 + sign * (e.clientX - tlSX);
    });
    ["pointerup", "pointercancel"].forEach((ev) =>
      tlScroll.addEventListener(ev, () => {
        if (!tlDown) return;
        tlDown = false;
        scheduleResume(); // 松手5秒无操作后恢复自动移动
      })
    );
  }

  /* ---------- 反馈：联系页右侧卡片组与左主列垂直居中对齐（左主列顶部对齐、高度随语言变化，故动态测差重算） ---------- */
  const contactSide = document.querySelector(".contact-side");
  const contactMain = document.querySelector(".chapter-inner.has-contact .chapter-main");
  function alignContactSide() {
    if (!contactSide || !contactMain) return;
    if (getComputedStyle(contactSide).position !== "absolute") { contactSide.style.transform = ""; return; } // 手机窄屏静态布局不干预
    contactSide.style.transform = "translateY(-50%)";   // 先归位，量卡片组自身中心
    const m = contactMain.getBoundingClientRect();
    const s = contactSide.getBoundingClientRect();
    const dy = Math.round((m.top + m.height / 2) - (s.top + s.height / 2));
    contactSide.style.transform = "translateY(calc(-50% + " + dy + "px))"; // 差值补偿，中心对准左主列
  }
  window.addEventListener("resize", alignContactSide);
  document.addEventListener("langchange", () => setTimeout(alignContactSide, 30));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignContactSide);
  alignContactSide();

  /* ---------- 多语言文字自适应（用户反馈：其他语言文本出框/标题换行过多） ----------
     fitBox: 元素在固定盒内溢出时逐步缩小字号（关于页长文/文化卡/部件标签等）
     fitLines: 标题限最多 N 行（设备页标题 "Tinggi" 三行→两行） */
  function fitBox(el) {
    if (!el || !el.offsetParent) return;
    el.style.fontSize = "";
    const parent = el.parentElement;
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = Math.max(9, size * 0.62);
    let guard = 24;
    while (guard-- > 0 &&
           (el.scrollHeight > parent.clientHeight + 2 || el.scrollWidth > parent.clientWidth + 2) &&
           size > min) {
      size -= 0.6;
      el.style.fontSize = size.toFixed(1) + "px";
    }
  }
  function fitLines(el, maxLines, minPx) {
    if (!el || !el.offsetParent) return;
    el.style.fontSize = "";
    const rows = () => {
      const r = document.createRange();
      r.selectNodeContents(el);
      // 反馈：bidi 混排（如阿语+英文）会被拆成多个 rect，按 y 坐标合并才算真实行数
      const rects = Array.from(r.getClientRects()).filter((x) => x.width > 4);
      const tops = [];
      rects.forEach((x) => {
        if (!tops.some((y) => Math.abs(y - x.top) < 6)) tops.push(x.top);
      });
      return tops.length;
    };
    const base = parseFloat(getComputedStyle(el).fontSize);
    // 反馈批注：字号不能缩得比英文版小太多——下限默认 0.78×原字号
    if (minPx == null) minPx = base * 0.78;
    let size = base;
    let guard = 30;
    while (guard-- > 0 && rows() > maxLines && size > minPx) {
      size -= 0.8;
      el.style.fontSize = size.toFixed(1) + "px";
    }
  }
  /* fitScale：整块等比缩放（部件墙/关于页行组——底部标签被裁时整体缩进可视区） */
  function fitScale(el) {
    if (!el || !el.offsetParent) return;
    el.style.transform = "";
    el.style.transformOrigin = "top center";
    const parent = el.parentElement;
    const sw = el.scrollWidth, sh = el.scrollHeight;
    const pw = parent.clientWidth, ph = parent.clientHeight;
    if (sh <= ph + 2 && sw <= pw + 2) return;
    const k = Math.min(0.98, (ph - 4) / sh, (pw - 4) / sw);
    if (k > 0 && k < 1) el.style.transform = "scale(" + k.toFixed(3) + ")";
  }
  function fitAll() {
    document.querySelectorAll(".prow-text").forEach(fitBox);
    document.querySelectorAll(".cul-body").forEach(fitBox);
    document.querySelectorAll(".wlab").forEach(fitBox);
    document.querySelectorAll(".hub-core").forEach(fitBox);
    // 设备页标题：英文版为两行大字——最多 2 行、下限 0.78×（批注：字号要跟英文版一样）
    document.querySelectorAll(".p19-head .content-title").forEach((el) => fitLines(el, 2, parseFloat(getComputedStyle(el).fontSize) * 0.75));
    // 普通/章节大标题：中文版为单行——其他语言同样单行（批注：-1 单独一行/两行标题换短句或缩字）
    document.querySelectorAll(".content-title").forEach((el) => { if (!el.closest(".p19-head")) fitLines(el, 1, parseFloat(getComputedStyle(el).fontSize) * 0.72); });
    document.querySelectorAll(".chapter-title").forEach((el) => fitLines(el, 1, parseFloat(getComputedStyle(el).fontSize) * 0.72));
    // 整块等比：部件墙（底部标签被裁）、关于页行组（文本贴底边）
    document.querySelectorAll(".wall").forEach(fitScale);
    document.querySelectorAll(".prof-rows").forEach(fitScale);
    // 时间轴振荡幅度自适应：内容不碰边框（批注：所有页面整体内容居中，不要碰到边框）
    document.querySelectorAll(".tl-scroll").forEach((el) => {
      const track = el.querySelector(".timeline");
      if (!track) return;
      const amp = Math.max(0, track.scrollWidth - el.clientWidth);
      el.style.setProperty("--tl-amp", Math.min(amp, el.clientWidth * 0.3).toFixed(0) + "px");
    });
  }
  document.addEventListener("langchange", () => setTimeout(fitAll, 80));
  document.addEventListener("pagechange", () => setTimeout(fitAll, 80));
  window.addEventListener("resize", () => setTimeout(fitAll, 120));
  window.addEventListener("load", fitAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fitAll(); setTimeout(fitAll, 600); });

  /* ---------- 成功案例卡片标题溢出改两行换行显示（用户决定：不再来回滚动，改纯 CSS 方案，
     溢出逻辑全部移除，见 styles.css .case-name 的 line-clamp 规则） ---------- */

  /* ---------- 参数表行多放不下时开纵向滚动（反馈：葡语等长译文底部行被裁） ---------- */
  function fixSpecTbls() {
    document.querySelectorAll(".spec-tbl, .xconfig-tbl-wrap, .lcfg-tbl-wrap").forEach((el) => {
      if (!el.offsetParent) return;
      el.classList.toggle("tbl-scrollable", el.scrollHeight > el.clientHeight + 4);
    });
  }
  document.addEventListener("langchange", () => setTimeout(fixSpecTbls, 150));
  document.addEventListener("pagechange", () => setTimeout(fixSpecTbls, 150));
  window.addEventListener("load", fixSpecTbls);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(fixSpecTbls, 650));

  /* （旧版时间轴拖拽已移除：与上方 RTL 感知版重复且方向公式冲突，会导致拖拽失效） */

  /* ---------- 初始 ---------- */
  countUp(slides[0]);

  /* 手机模式：组成页图片点击放大（灯箱），点任意处关闭 */
  const lb = document.createElement("div");
  lb.className = "xd-lightbox";
  lb.innerHTML = '<img alt="preview">';
  document.body.appendChild(lb);
  lb.addEventListener("click", () => lb.classList.remove("on"));
  document.querySelectorAll(".coil-page .glass-panel img").forEach((im) => {
    im.addEventListener("click", () => {
      if (!window.matchMedia("(max-width: 720px)").matches) return; /* 仅手机模式启用 */
      lb.querySelector("img").src = im.src;
      lb.classList.add("on");
    });
  });

  /* 组成页箭头区：指针拖拽兜底——部分手机浏览器原生横向滚动会被纵向翻页手势劫持 */
  const coilMap = document.querySelector(".coil-page .coil-map");
  if (coilMap) {
    let cDown = false, cSX = 0, cSL = 0, cMoved = false;
    coilMap.addEventListener("mousedown", (e) => e.stopPropagation()); /* 不触发整页纵向拖动 */
    coilMap.addEventListener("pointerdown", (e) => { cDown = true; cMoved = false; cSX = e.clientX; cSL = coilMap.scrollLeft; });
    window.addEventListener("pointermove", (e) => {
      if (!cDown) return;
      const dx = e.clientX - cSX;
      if (!cMoved && Math.abs(dx) < 6) return;
      cMoved = true;
      coilMap.scrollLeft = cSL - dx;
    });
    const cUp = () => { cDown = false; };
    window.addEventListener("pointerup", cUp);
    window.addEventListener("pointercancel", cUp);
  }

  /* P44 品牌形象：左侧方形轮播自动左右滑动，悬停暂停 */
  const bcTrack = document.querySelector(".bc-track");
  if (bcTrack) {
    const bcN = bcTrack.children.length;
    const bcDots = document.querySelectorAll(".bc-dots i");
    // 反馈：RTL 下 flex 从右向左排帧，translateX 必须取正方向，否则滑进空白区（照片"消失"）。
    // dir 由 i18n 异步设置——必须每次切换时实时读取，不能在初始化时固化
    let bcIdx = 0, bcTimer = null;
    const bcGo = (i) => {
      bcIdx = (i + bcN) % bcN;
      const sign = document.documentElement.dir === "rtl" ? "" : "-";
      bcTrack.style.transform = "translateX(" + sign + bcIdx * 100 + "%)";
      bcDots.forEach((d, j) => d.classList.toggle("on", j === bcIdx));
    };
    const bcStart = () => { clearInterval(bcTimer); bcTimer = setInterval(() => bcGo(bcIdx + 1), 3200); };
    bcGo(0); bcStart();
    const bcBox = bcTrack.parentElement;
    bcBox.addEventListener("pointerenter", () => clearInterval(bcTimer));
    bcBox.addEventListener("pointerleave", bcStart);
  }

  /* ---------- 成功案例双列：自动垂直无缝滚动（悬停/拖拽暂停，手动滚动随时接管） ---------- */
  document.querySelectorAll(".cg-list").forEach((list) => {
    if (list.dataset.cgInit) return;
    list.dataset.cgInit = "1";
    let drag = false, acc = 0;
    list.addEventListener("pointerdown", () => { drag = true; });
    window.addEventListener("pointerup", () => { drag = false; });
    (function step() {
      if (!drag && !list.matches(":hover") && list.offsetParent !== null) {
        acc += 0.45;
        const d = Math.floor(acc);
        if (d >= 1) {
          acc -= d;
          list.scrollTop += d;
          const half = list.scrollHeight / 2;
          if (list.scrollTop >= half) list.scrollTop -= half;
        }
      }
      requestAnimationFrame(step);
    })();
  });

  /* 手机窄屏自动进入浏览模式：页面可上下滑动、高度自适应（反馈#77） */
  const mqMobile = window.matchMedia("(max-width: 720px)");
  function autoScrollMode() {
    if (mqMobile.matches && !scrollMode) toggleScrollMode();
  }
  if (mqMobile.addEventListener) mqMobile.addEventListener("change", autoScrollMode);
  autoScrollMode();
})();

  /* P14 成功案例：两组 8 图+标签 定时自动切换（悬停暂停，圆点可点） */
  const caseStage = document.querySelectorAll(".case-group");
  if (caseStage.length > 1) {
    const caseDots = document.querySelectorAll(".case-dot");
    const caseWrap = document.querySelector(".case-wrap");
    let ci = 0, cTimer = null;
    const caseShow = (i) => {
      ci = i;
      caseStage.forEach((g, k) => g.classList.toggle("on", k === i));
      caseDots.forEach((d, k) => d.classList.toggle("on", k === i));
    };
    const caseStart = () => {
      clearInterval(cTimer);
      cTimer = setInterval(() => caseShow((ci + 1) % caseStage.length), 5000);
    };
    caseDots.forEach((d, k) => d.addEventListener("click", () => { caseShow(k); caseStart(); }));
    if (caseWrap) {
      caseWrap.addEventListener("mouseenter", () => clearInterval(cTimer));
      caseWrap.addEventListener("mouseleave", caseStart);
    }
    caseStart();
  }
