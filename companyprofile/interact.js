/* ============================================================
 * 炫德 2027 演示稿 · 交互增强模块
 *  1) 封面 three.js 3D 线框地球（办事处光点 + 拖拽旋转 + 自动旋转）
 *  2) P6 three.js 3D 办事处地球（可拖拽自转 + 点击坐标显示详情）
 *  3) P49 echarts 全球客户分布地图
 *  4) P56 matter.js 线缆盘物理彩蛋
 *  5) 封面本地日期时间实时钟
 * 全部懒初始化：翻到对应页才启动，翻走自动暂停渲染。
 * ============================================================ */
window.__xdDebug = {};
(function () {
  "use strict";

  /* ---------- 公共：当前页 / 当前语言 ---------- */
  var activePage = 1;
  function curLang() { return document.documentElement.lang === "en" ? "en" : "zh"; }
  // 是否中文模式（排版细节如全角冒号仍按中文处理；文本取词统一走 L() → main.js 多语言字典）
  function curLangZh() { return document.documentElement.lang.indexOf("zh") === 0; }
  // 多语言取词：zh 原文 + en 原文，由 main.js 的 I18N 字典按当前语言给出译文（缺失回退）
  function L(zh, en) {
    if (window.__i18nText) return window.__i18nText(zh, en);
    return document.documentElement.lang === "en" ? en : zh;
  }
  document.addEventListener("pagechange", function (e) {
    activePage = e.detail.page;
    pageChanged();
  });
  function pageChanged() {
    globe.page = activePage;
    officeGlobe.page = activePage;
    clientGlobe.page = activePage;
    var lastPageNo = document.querySelectorAll(".slide").length || 52;  // 反馈#148：尾页号动态取总页数（合并页后 53→52 也能命中）
    if (activePage === 1) globe.ensure();
    if (activePage === 6) officeGlobe.ensure();
    if (activePage === 7) org3d.ensure();
    if (activePage === 47) clientGlobe.ensure();
    if (activePage === lastPageNo) endDia.ensure();   // 尾页背景钻石（反馈#102）
  }

  /* ============================================================
   * 模块 1：three.js 3D 地球（封面）
   * ============================================================ */
  var globe = {
    page: 1, inited: false, ok: false,
    ensure: function () { if (!this.inited) { this.inited = true; this.init(); } },
    init: function () {
      if (!window.THREE) return;
      var canvas = document.getElementById("globe3d");
      if (!canvas) return;
      try {
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 10);
        camera.position.set(0, 0, 3.2);

        var world = new THREE.Group();   // 自转组
        scene.add(world);

        var BLUE = 0x5b7cff, BLUE2 = 0x2a4ec0, GOLD = 0xd8b76a;

        // 经纬网
        function ring(r, y, color, op) {
          var pts = [];
          for (var i = 0; i <= 128; i++) {
            var a = (i / 128) * Math.PI * 2;
            pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
          }
          var g = new THREE.BufferGeometry().setFromPoints(pts);
          return new THREE.Line(g, new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: op }));
        }
        var lat;
        for (lat = -75; lat <= 75; lat += 15) {
          var rad = (lat * Math.PI) / 180;
          world.add(ring(Math.cos(rad), Math.sin(rad), BLUE, lat === 0 ? 0.55 : 0.3));
        }
        for (var lon = 0; lon < 180; lon += 15) {
          var g2 = new THREE.BufferGeometry();
          var pts2 = [];
          for (var i2 = 0; i2 <= 128; i2++) {
            var a2 = (i2 / 128) * Math.PI * 2;
            pts2.push(new THREE.Vector3(Math.cos(a2), Math.sin(a2), 0));
          }
          g2.setFromPoints(pts2);
          var circle = new THREE.Line(g2, new THREE.LineBasicMaterial({ color: BLUE2, transparent: true, opacity: 0.28 }));
          circle.rotation.y = (lon * Math.PI) / 180;
          world.add(circle);
        }

        // 大气辉光
        var atmo = new THREE.Mesh(
          new THREE.SphereGeometry(1.02, 32, 32),
          new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.07, side: THREE.BackSide })
        );
        scene.add(atmo);

        // 经纬度 -> 三维坐标
        function ll(latD, lonD, r) {
          var phi = (90 - latD) * Math.PI / 180;
          var theta = (lonD + 180) * Math.PI / 180;
          return new THREE.Vector3(
            -r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta)
          );
        }
        var OFFICES = [
          [31.23, 121.47, true],   // 上海总部
          [55.75, 37.62, false],   // 莫斯科
          [30.04, 31.24, false],   // 开罗
          [6.45, 3.39, false],     // 拉各斯
          [24.71, 46.72, false],   // 利雅得
          [31.55, 74.35, false],   // 拉合尔
          [23.81, 90.41, false],   // 达卡
          [-6.21, 106.85, false],  // 雅加达
          [19.43, -99.13, false]   // 墨西哥城（反馈#65：背景地球加墨西哥定位点）
        ];
        var markers = [];
        OFFICES.forEach(function (o) {
          var isHQ = o[2];
          var m = new THREE.Mesh(
            new THREE.SphereGeometry(isHQ ? 0.035 : 0.022, 12, 12),
            new THREE.MeshBasicMaterial({ color: isHQ ? GOLD : 0x7fa0ff })
          );
          m.position.copy(ll(o[0], o[1], 1.01));
          world.add(m);
          markers.push({ mesh: m, hq: isHQ });

          // HQ 光环
          if (isHQ) {
            var halo = new THREE.Mesh(
              new THREE.RingGeometry(0.05, 0.075, 32),
              new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
            );
            halo.position.copy(m.position);
            halo.lookAt(0, 0, 0);
            world.add(halo);
          }
        });

        // 初始姿态：让亚欧面向镜头
        world.rotation.y = 4.4;
        world.rotation.z = 0.35;

        // 尺寸
        function resize() {
          var rect = canvas.parentElement.getBoundingClientRect();
          var size = Math.min(rect.width, window.innerHeight * 0.62);
          size = Math.max(260, Math.min(size, 520));
          var px = size * Math.min(window.devicePixelRatio || 1, 2);
          canvas.style.width = size + "px";
          canvas.style.height = size + "px";
          canvas.width = px; canvas.height = px;
          renderer.setSize(size, size, false);
          camera.aspect = 1;
          camera.updateProjectionMatrix();
        }
        resize();
        window.addEventListener("resize", function () { resize(); });

        // 鼠标视差
        var targetTilt = 0, tilt = 0;
        document.querySelector(".slide-cover") &&
          window.addEventListener("mousemove", function (e) {
            targetTilt = (e.clientY / window.innerHeight - 0.5) * 0.25;
          });

        // 拖拽旋转（标注反馈：地球鼠标可拖动，平时自动旋转）
        var dragging = false, lastX = 0, lastY = 0, idleAt = 0, dragVelY = 0;
        canvas.addEventListener("pointerdown", function (e) {
          dragging = true; lastX = e.clientX; lastY = e.clientY;
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });
        canvas.addEventListener("pointermove", function (e) {
          if (!dragging) return;
          var dx = e.clientX - lastX, dy = e.clientY - lastY;
          lastX = e.clientX; lastY = e.clientY;
          world.rotation.y += dx * 0.005;
          world.rotation.z = Math.max(-0.8, Math.min(0.8, world.rotation.z + dy * 0.004));
          dragVelY = dx * 0.005;
          idleAt = performance.now();
        });
        function endDrag() { dragging = false; idleAt = performance.now(); }
        canvas.addEventListener("pointerup", endDrag);
        canvas.addEventListener("pointercancel", endDrag);

        var t0 = performance.now();
        var self = this;
        function loop(now) {
          requestAnimationFrame(loop);
          if (self.page !== 1 || document.hidden) return;
          var t = (now - t0) / 1000;
          if (!dragging) {
            world.rotation.y += (now - idleAt > 1200) ? 0.0016 : dragVelY * 0.94; // 停止拖拽后惯性衰减，随后恢复自动旋转
            dragVelY *= 0.94;
            tilt += (targetTilt - tilt) * 0.04;
            scene.rotation.x = tilt;                        // 视差
          }
          markers.forEach(function (mk, i) {                // 光点呼吸
            var s = 1 + Math.sin(t * 2 + i * 0.9) * 0.25;
            mk.mesh.scale.setScalar(s);
          });
          renderer.render(scene, camera);
        }
        requestAnimationFrame(loop);
        this.ok = true;
        this.page = activePage;
      } catch (err) { /* WebGL 不可用时静默降级 */ }
    }
  };

  /* ============================================================
   * 模块 2：P6 three.js 3D 办事处地球
   *  可拖拽 + 自动旋转；点击坐标点停留显示详情（下方面板）
   * ============================================================ */
  // 反馈#76：城市标注（中英文各按语言）、去掉面板电话邮箱、墨西哥地址"敬请期待"、中国总部中文版地址用中文
  // 联系人数据转录自宣传页（名字全版本英文）；头像裁剪自宣传页 assets/contacts/*.jpg
  var OFFICE_DATA = [
    { zh: "中国总部", en: "China HQ", city: "Shanghai", cityZh: "上海", country: "China", iso: "cn", flag: "🇨🇳", lat: 31.23, lon: 121.47, hq: true,
      cities: [["Shanghai", "上海"], ["Changzhou", "常州"]],
      addr: [
        { lz: "总部", le: "Headquarters", zh: "上海市杨浦区大连路950号", en: "No.950 Dalian Road, Yangpu District, Shanghai, China" },
        { lz: "工厂", le: "Factory", zh: "江苏省常州市金坛区金城大道118号", en: "No.118, Jincheng Avenue, Jintan District, Changzhou, Jiangsu Province, China" }
      ],
      contacts: [
        { name: "Mr. Kevin Lee", tag: "上海总部", tagEn: "Shanghai HQ", tel: "+86 183 1712 2980", mail: "18317122980@shineworldgroup.com", ava: "kevin-lee" },
        { name: "Mr. Terry Yang", tag: "常州工厂", tagEn: "Changzhou FTY", tel: "+86 183 1712 2986", mail: "18317122986@shineworldgroup.com", ava: "terry" }
      ] },
    { zh: "俄罗斯办事处", en: "Russia Office", city: "Moscow", cityZh: "莫斯科", country: "Russia", iso: "ru", flag: "🇷🇺", lat: 55.75, lon: 37.62,
      addr: { en: "Office 314, Ul. Shepkina 28, Moscow, Russia" },
      contacts: [
        { name: "Mr. James Dong", tel: "+86 183 1712 2990", mail: "18317122990@shineworldgroup.com", ava: "james" },
        { name: "Mr. Andrei Surnin", tel: "+7 977 512 6707", mail: "79775126707@shineworldgroup.com", ava: "andrei" }
      ] },
    { zh: "埃及办事处", en: "Egypt Office", city: "Cairo", cityZh: "开罗", country: "Egypt", iso: "eg", flag: "🇪🇬", lat: 30.04, lon: 31.24,
      addr: { en: "Ahmed Mohamam St., Second New Cairo, Cairo Governorate, Mostafa Kamal Axis, Egypt" },
      contacts: [
        { name: "Mr. Jarvan Song", tel: "+86 183 1712 2985", mail: "18317122985@shineworldgroup.com", ava: "jarvan" },
        { name: "Mr. Eng Mostafa", tel: "+20 100 877 3668", mail: "1008773668@shineworldgroup.com", ava: "mostafa" }
      ] },
    { zh: "尼日利亚办事处", en: "Nigeria Office", city: "Lagos", cityZh: "拉各斯", country: "Nigeria", iso: "ng", flag: "🇳🇬", lat: 6.45, lon: 3.39,
      addr: { en: "No. 29A Remi-Fani Kayode Avenue, GRA, Ikeja, Lagos State, Nigeria" },
      contacts: [
        { name: "Ms. Apple Manar", tel: "+86 150 2105 4880", mail: "15021054880@shineworldgroup.com", ava: "apple" },
        { name: "Mr. Stanley Obiekezie", tel: "+234 901 278 2686", mail: "2349012782686@shineworldgroup.com", ava: "stanley" }
      ] },
    { zh: "沙特办事处", en: "Saudi Arabia Office", city: "Riyadh", cityZh: "利雅得", country: "Saudi Arabia", iso: "sa", flag: "🇸🇦", lat: 24.71, lon: 46.72,
      addr: { en: "Office 12, Alolaya Center, 6737 Al Olaya, 2935 King Fahad Dist., 12211 Riyadh, Saudi Arabia" },
      contacts: [
        { name: "Mr. Jarvan Song", tel: "+86 183 1712 2985", mail: "18317122985@shineworldgroup.com", ava: "jarvan" },
        { name: "Mr. Hussein Al Baridi", tel: "+966 56 507 8458", mail: "966565078458@shineworldgroup.com", ava: "hussein" }
      ] },
    { zh: "巴基斯坦办事处", en: "Pakistan Office", city: "Lahore", cityZh: "拉合尔", country: "Pakistan", iso: "pk", flag: "🇵🇰", lat: 31.55, lon: 74.35,
      addr: { en: "Jannat Height, 5th Floor, 13 Shershah Commercial Sector F, Bahria Town, Lahore, Pakistan" },
      contacts: [
        { name: "Mr. Kevin Lee", tel: "+86 183 1712 2980", mail: "18317122980@shineworldgroup.com", ava: "kevin-lee" },
        { name: "Mr. Irfan Anwar", tel: "+92 333 978 5442", mail: "aftersales-service-pk@shineworldgroup.com", ava: "irfan" }
      ] },
    { zh: "孟加拉办事处", en: "Bangladesh Office", city: "Dhaka", cityZh: "达卡", country: "Bangladesh", iso: "bd", flag: "🇧🇩", lat: 23.81, lon: 90.41,
      addr: { en: "DOHS Baridhara, Road No-7, House No-437, Floor No-5A, Dhaka-1206, Bangladesh" },
      contacts: [
        { name: "Mr. Kevin Lee", tel: "+86 183 1712 2980", mail: "18317122980@shineworldgroup.com", ava: "kevin-lee" },
        { name: "Mr. Imdad Haque", tel: "+880 1332 873 707", mail: "8801332873707@shineworldgroup.com", ava: "hoque" }
      ] },
    { zh: "印尼办事处", en: "Indonesia Office", city: "Tangerang", cityZh: "坦格朗", country: "Indonesia", iso: "id", flag: "🇮🇩", lat: -6.21, lon: 106.85,
      addr: { en: "Jalok 3 Sanwaya Citrine Cluster, Citrine 7 Street No. 12 Block F2, Sendang Jaya-Indanjaya Subdistrict, Tangerang, Banten Province, Indonesia 15550" },
      contacts: [
        { name: "Mr. Kevin Lee", tel: "+86 183 1712 2980", mail: "18317122980@shineworldgroup.com", ava: "kevin-lee" },
        { name: "Ms. Jenila", tel: "+62 813 1127 1847", mail: "81311271847@shineworldgroup.com", ava: "jenila" }
      ] },
    { zh: "墨西哥办事处", en: "Mexico Office", city: "Mexico City", cityZh: "墨西哥城", country: "Mexico", iso: "mx", flag: "🇲🇽", lat: 19.43, lon: -99.13,
      addr: { en: "Coming Soon", zh: "敬请期待" },
      contacts: [
        { name: "Mr. Kevin Lee", tel: "+86 183 1712 2980", mail: "18317122980@shineworldgroup.com", ava: "kevin-lee" },
        { name: "Mr. Luis", tel: "+52 222 238 9712", mail: "luis.rosete@mbconsultoria.org", ava: "luis" }
      ] }
  ];

  var officeGlobe = {
    page: 1, inited: false,
    ensure: function () { if (!this.inited) { this.inited = true; this.init(); } },
    init: function () {
      if (!window.THREE) return;
      var canvas = document.getElementById("officeGlobe");
      if (!canvas) return;
      var wrap = canvas.parentElement;
      var infoBox = document.getElementById("oglobeInfo");
      var self = this;
      try {
        // 反馈#81：星空——随机生成闪烁星星（微星+亮星两层）
        (function () {
          var box = document.getElementById("spaceStars");
          if (!box || box.childElementCount) return;
          var html = "";
          for (var i = 0; i < 110; i++) {
            var s = Math.random() * 2 + 1;
            html += '<i style="left:' + (Math.random() * 100).toFixed(2) + '%;top:' + (Math.random() * 100).toFixed(2) +
              '%;width:' + s.toFixed(1) + 'px;height:' + s.toFixed(1) +
              'px;animation-delay:' + (Math.random() * 3.2).toFixed(2) + 's;animation-duration:' + (2.4 + Math.random() * 2.6).toFixed(2) + 's"></i>';
          }
          for (var j = 0; j < 14; j++) {
            var b = Math.random() * 3 + 3;
            html += '<i style="left:' + (Math.random() * 100).toFixed(2) + '%;top:' + (Math.random() * 100).toFixed(2) +
              '%;width:' + b.toFixed(1) + 'px;height:' + b.toFixed(1) +
              'px;box-shadow:0 0 8px rgba(200,220,255,0.8);animation-delay:' + (Math.random() * 3.2).toFixed(2) + 's"></i>';
          }
          box.innerHTML = html;
        })();
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 10);
        camera.position.set(0, 0, 3.2);
        var world = new THREE.Group();
        scene.add(world);
        var BLUE = 0x5b7cff, BLUE2 = 0x2a4ec0, GOLD = 0xd8b76a;

        // 经纬网（与封面同款骨架）
        function ring(r, y, color, op) {
          var pts = [];
          for (var i = 0; i <= 128; i++) {
            var a = (i / 128) * Math.PI * 2;
            pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
          }
          var g = new THREE.BufferGeometry().setFromPoints(pts);
          return new THREE.Line(g, new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: op }));
        }
        for (var lat = -75; lat <= 75; lat += 15)
          world.add(ring(Math.cos(lat * Math.PI / 180), Math.sin(lat * Math.PI / 180), BLUE, lat === 0 ? 0.55 : 0.3));
        for (var lon = 0; lon < 180; lon += 15) {
          var g2 = new THREE.BufferGeometry();
          var pts2 = [];
          for (var i2 = 0; i2 <= 128; i2++) {
            var a2 = (i2 / 128) * Math.PI * 2;
            pts2.push(new THREE.Vector3(Math.cos(a2), Math.sin(a2), 0));
          }
          g2.setFromPoints(pts2);
          var circle = new THREE.Line(g2, new THREE.LineBasicMaterial({ color: BLUE2, transparent: true, opacity: 0.28 }));
          circle.rotation.y = (lon * Math.PI) / 180;
          world.add(circle);
        }
        var atmo = new THREE.Mesh(
          new THREE.SphereGeometry(1.02, 32, 32),
          new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.08, side: THREE.BackSide })
        );
        scene.add(atmo);

        // 国界线（反馈#60：复用 P49 的 world-geo.js GeoJSON）
        if (window.WORLD_GEO) {
          var bpts = [];
          window.WORLD_GEO.features.forEach(function (f) {
            var polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
            polys.forEach(function (poly) {
              poly.forEach(function (ring) {
                var prev = null;
                ring.forEach(function (p) {
                  var v = ll(p[1], p[0], 1.002);
                  if (prev) { bpts.push(prev); bpts.push(v); }
                  prev = v;
                });
              });
            });
          });
          var bgeo = new THREE.BufferGeometry().setFromPoints(bpts);
          world.add(new THREE.LineSegments(bgeo, new THREE.LineBasicMaterial({ color: 0x7fa0ff, transparent: true, opacity: 0.4 })));
        }

        function ll(latD, lonD, r) {
          var phi = (90 - latD) * Math.PI / 180;
          var theta = (lonD + 180) * Math.PI / 180;
          return new THREE.Vector3(
            -r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta)
          );
        }

        // 坐标点 + HTML 标签（英文国名，标注反馈：改成China，坐标名称也是）
        var markers = [], hitMeshes = [];
        OFFICE_DATA.forEach(function (o, i) {
          var m = new THREE.Mesh(
            new THREE.SphereGeometry(o.hq ? 0.038 : 0.024, 12, 12),
            new THREE.MeshBasicMaterial({ color: o.hq ? GOLD : 0x7fa0ff })
          );
          m.position.copy(ll(o.lat, o.lon, 1.01));
          world.add(m);
          // 放大的隐形命中球，方便点击
          var hit = new THREE.Mesh(
            new THREE.SphereGeometry(0.085, 8, 8),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
          );
          hit.position.copy(m.position);
          hit.userData.idx = i;
          world.add(hit);
          hitMeshes.push(hit);
          if (o.hq) {
            var halo = new THREE.Mesh(
              new THREE.RingGeometry(0.055, 0.08, 32),
              new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
            );
            halo.position.copy(m.position);
            halo.lookAt(0, 0, 0);
            world.add(halo);
          }
          markers.push({ mesh: m, data: o, idx: i });
        });

        world.rotation.y = 4.4;
        world.rotation.z = 0.3;

        function resize() {
          var rect = wrap.getBoundingClientRect();
          var size = Math.min(rect.width, rect.height, window.innerHeight * 0.52);
          size = Math.max(240, size);
          var px = size * Math.min(window.devicePixelRatio || 1, 2);
          canvas.style.width = size + "px";
          canvas.style.height = size + "px";
          canvas.width = px; canvas.height = px;
          renderer.setSize(size, size, false);
          camera.aspect = 1;
          camera.updateProjectionMatrix();
        }
        resize();
        window.addEventListener("resize", function () { resize(); });

        // 拖拽 + 自动旋转
        var dragging = false, lastX = 0, lastY = 0, idleAt = 0, velY = 0.0016, spin = 0.0016;
        canvas.addEventListener("pointerdown", function (e) {
          dragging = true; lastX = e.clientX; lastY = e.clientY;
          targetRotY = null; targetRotX = null; facing = false; // 手动接管，取消对准
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });
        canvas.addEventListener("pointermove", function (e) {
          if (!dragging) return;
          var dx = e.clientX - lastX, dy = e.clientY - lastY;
          lastX = e.clientX; lastY = e.clientY;
          world.rotation.y += dx * 0.005;
          world.rotation.z = Math.max(-0.8, Math.min(0.8, world.rotation.z + dy * 0.004));
          velY = dx * 0.005;
          idleAt = performance.now();
        });
        function endDrag() { dragging = false; idleAt = performance.now(); }
        canvas.addEventListener("pointerup", endDrag);
        canvas.addEventListener("pointercancel", endDrag);

        // 点击坐标 → 停留显示详情（下方面板）；反馈#60：国旗图片、去城市、去坐标
        // 反馈#71：pinned=选中办事处下标（null=默认态）；选中点变青色（其余点与中国不变色）、中国向选中点发虚线弧；再点一次恢复默认
        var CYAN = 0x3ee6ff;
        var ray = new THREE.Raycaster(), mouseV = new THREE.Vector2(), pinned = null, targetRotY = null, targetRotX = null, facing = false, lastOffice = null;
        function showInfo(o) {
          lastOffice = o; // 记录当前办事处，切语言时重渲染
          var zhMode = curLangZh();
          // 城市 tag：支持多标签（中国总部=上海+常州），其余单城市；地址：支持总部/工厂多行
          // 多语言：城市名按字典翻译（缺失回退英文）；地址文本按用户要求保持英文原文（中文模式用中文）
          var cityHtml;
          if (o.cities) {
            cityHtml = o.cities.map(function (c) {
              return '<span class="oi-city">' + L(c[1], c[0]) + "</span>";
            }).join(" ");
          } else {
            cityHtml = '<span class="oi-city">' + L(o.cityZh || o.city, o.city) + "</span>";
          }
          var addrHtml = "";
          if (Array.isArray(o.addr)) {
            addrHtml = o.addr.map(function (a) {
              var label = L(a.lz, a.le || a.lz).replace(/[:：]\s*$/, "");
              var txt = zhMode ? (a.zh || a.en) : a.en;
              return '<div class="oi-meta">' + label + (zhMode ? "：" : ": ") + txt + "</div>";
            }).join("");
          } else if (o.addr) {
            var addrTxt = zhMode ? (o.addr.zh || o.addr.en) : o.addr.en;
            var addrLabel = L("地址：", "Address: ").replace(/[:：]\s*$/, "");
            addrHtml = '<div class="oi-meta">' + addrLabel + (zhMode ? "：" : ": ") + addrTxt + "</div>";
          }
          infoBox.innerHTML =
            '<div class="oi-body">' +
            '<img class="oi-flagimg" src="assets/flags/' + o.iso + '.svg" alt="">' +
            '<div class="oi-main">' +
            '<div class="oi-name">' + L(o.zh, o.en) + " " + cityHtml + "</div>" +
            addrHtml +
            "</div></div>";
        }
        // 反馈#76：右侧联系人卡（圆形头像+名字+电话+邮箱），随选中办事处切换；默认态隐藏
        var contactBox = document.getElementById("oglobeContacts");
        function renderContacts(o) {
          if (!contactBox) return;
          if (!o || !(o.contacts || []).length) { contactBox.classList.remove("show"); return; }
          contactBox.innerHTML = (o.contacts || []).map(function (c) {
            var tag = c.tag ? '<span class="oc-tag">' + L(c.tag, c.tagEn || c.tag) + "</span>" : "";
            return '<div class="ocard">' +
              '<img class="oc-ava" src="assets/contacts/' + c.ava + '.jpg" alt="">' +
              '<div class="oc-main">' +
              '<div class="oc-name">' + c.name + tag + "</div>" +
              '<div class="oc-line"><span class="oc-ic">✆</span><b>' + c.tel + "</b></div>" +
              '<div class="oc-line oc-mail"><span class="oc-ic">✉</span><b>' + c.mail + "</b></div>" +
              "</div></div>";
          }).join("");
          contactBox.classList.add("show");
        }
        // 反馈#60/#70：对准逻辑抽成公共函数——底部按钮与球上点击坐标点都能把地球转正
        function focusMarker(mk) {
          facing = false;
          // Euler XYZ：矢量先过 Rz(倾斜) 再过 Ry(自转) 再过 Rx(俯仰)——逐级反解角度
          var q = mk.mesh.position.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), world.rotation.z);
          targetRotY = -Math.atan2(q.x, q.z); // 经度转到正对镜头
          var q2 = q.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), targetRotY);
          targetRotX = Math.max(-0.5, Math.min(0.5, Math.atan2(q2.y, q2.z))); // 纬度对准（限幅防翻滚）
        }
        // 中国总部 → 选中点之间的球面弧形虚线
        var linkLine = null;
        function clearLink() {
          if (linkLine) { world.remove(linkLine); linkLine.geometry.dispose(); linkLine.material.dispose(); linkLine = null; }
        }
        function setLink(mk) {
          clearLink();
          if (mk.idx === 0) return; // 中国自己不连线
          var a = markers[0].mesh.position.clone().normalize();
          var b = mk.mesh.position.clone().normalize();
          var angle = a.angleTo(b), pts = [];
          var N = Math.max(24, Math.round(angle * 24));
          for (var i = 0; i <= N; i++) {
            var t = i / N, st = Math.sin(angle);
            var p = st < 1e-6 ? a.clone()
              : a.clone().multiplyScalar(Math.sin((1 - t) * angle) / st).add(b.clone().multiplyScalar(Math.sin(t * angle) / st)).normalize();
            pts.push(p.multiplyScalar(1.035)); // 弧线略微抬离球面
          }
          var g = new THREE.BufferGeometry().setFromPoints(pts);
          // 渐变虚线：中国端橙 → 选中端青（LineDashedMaterial 需逐顶点着色）
          var cA = new THREE.Color(0xffa050), cB = new THREE.Color(CYAN);
          var colors = new Float32Array((N + 1) * 3);
          for (var k = 0; k <= N; k++) {
            var c = cA.clone().lerp(cB, k / N);
            colors[k * 3] = c.r; colors[k * 3 + 1] = c.g; colors[k * 3 + 2] = c.b;
          }
          g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          linkLine = new THREE.Line(g, new THREE.LineDashedMaterial({ vertexColors: true, dashSize: 0.055, gapSize: 0.035, transparent: true, opacity: 0.95 }));
          linkLine.computeLineDistances();
          world.add(linkLine);
        }
        // 恢复默认状态：清连线、清按钮高亮、面板回到中国总部、恢复自转
        function resetOffice() {
          pinned = null;
          clearLink();
          chips.forEach(function (c2) { c2.classList.remove("active"); });
          showInfo(OFFICE_DATA[0]);
          renderContacts(null); // 反馈#78：默认态不显示联系人卡
          targetRotY = null; targetRotX = null; facing = false;
          idleAt = performance.now();
        }
        // 选择/取消选择（再点同一个即恢复默认）
        function selectOffice(i) {
          if (pinned === i) { resetOffice(); return; }
          pinned = i;
          var mk = markers[i];
          // 高亮按 data-idx 对齐（按钮显示顺序 ≠ 数据顺序，俄罗斯排在尼日利亚后面）
          chips.forEach(function (c2) { c2.classList.toggle("active", parseInt(c2.dataset.idx, 10) === i); });
          showInfo(mk.data);
          renderContacts(mk.data);
          setLink(mk);
          focusMarker(mk);
        }
        var chips = document.querySelectorAll(".office-strip .ochip");
        chips.forEach(function (chip) {
          chip.addEventListener("click", function () {
            var i = parseInt(chip.dataset.idx, 10);
            if (markers[i]) selectOffice(i);
          });
        });
        // 默认面板显示中国总部；联系人卡默认隐藏（选中办事处才出现）
        showInfo(OFFICE_DATA[0]);
        renderContacts(null);
        // 切换语言时同步刷新下方面板与联系人卡（选中时才重渲染）
        document.addEventListener("langchange", function () {
          if (lastOffice) showInfo(lastOffice);
          if (pinned !== null && markers[pinned]) renderContacts(markers[pinned].data);
        });
        canvas.addEventListener("click", function (e) {
          var rect = canvas.getBoundingClientRect();
          mouseV.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          mouseV.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          ray.setFromCamera(mouseV, camera);
          var hits = ray.intersectObjects(hitMeshes);
          if (!hits.length) return;
          selectOffice(hits[0].object.userData.idx); // 与按钮同逻辑：选中/再点恢复默认
        });

        var t0 = performance.now();
        function loop(now) {
          requestAnimationFrame(loop);
          if (self.page !== 6 || document.hidden) return;
          var t = (now - t0) / 1000;
          if (!dragging) {
            if (targetRotY !== null) {
              // 平滑转到目标姿态：经度+纬度都正对镜头（最短路径）
              var cur = world.rotation.y;
              var diff = ((targetRotY - cur + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
              var diffX = (targetRotX || 0) - world.rotation.x;
              world.rotation.y += diff * 0.08;
              world.rotation.x += diffX * 0.08;
              if (Math.abs(diff) < 0.01 && Math.abs(diffX) < 0.01) {
                world.rotation.y = targetRotY; world.rotation.x = targetRotX || 0;
                targetRotY = null; targetRotX = null;
                facing = true; idleAt = performance.now(); // 对准后停留，6秒无操作再恢复自转
              }
            } else if (!facing || now - idleAt > 6000) {
              world.rotation.y += (now - idleAt > 1200) ? spin : velY;
              velY += (spin - velY) * 0.03;
            }
          }
          markers.forEach(function (mk, i) {
            var isSel = pinned === i;
            var s = isSel ? 1.9 : 1 + Math.sin(t * 2 + i * 0.9) * 0.25;
            mk.mesh.scale.setScalar(s);
            // 默认态：中国金/其他淡蓝；选中态：仅选中点变青色，其余（含中国）保持默认色
            var col;
            if (mk.data.hq) col = GOLD;
            else if (isSel) col = CYAN;
            else col = 0x7fa0ff;
            mk.mesh.material.color.setHex(col);
          });
          if (linkLine) linkLine.material.opacity = 0.72 + Math.sin(t * 3) * 0.25; // 虚线呼吸
          renderer.render(scene, camera);
        }
        requestAnimationFrame(loop);
        this.page = activePage;
        if (window.__xdDebug) window.__xdDebug.officeGlobe = { markers: markers, hitMeshes: hitMeshes, world: world, camera: camera, canvas: canvas };
      } catch (err) { /* WebGL 不可用时静默降级 */ }
    }
  };

  /* ============================================================
   * 模块 3：P49 全球客户分布 3D 地球（无框、菱形光点、多语言你好）
   * ============================================================ */
  var clientGlobe = {
    page: 1, inited: false,
    ensure: function () { if (!this.inited) { this.inited = true; this.init(); } },
    init: function () {
      if (!window.THREE) return;
      var canvas = document.getElementById("clientGlobe");
      if (!canvas) return;
      var wrap = canvas.parentElement;
      var labelsBox = document.getElementById("cglobeLabels");
      var self = this;
      try {
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 10);
        camera.position.set(0, 0, 3.2);
        var world = new THREE.Group();
        scene.add(world);
        var BLUE = 0x8aa4ff, BLUE2 = 0x4a66e8, GOLD = 0xd8b76a;

        // 实心浅色球体（无框，遮挡背面光点）
        world.add(new THREE.Mesh(
          new THREE.SphereGeometry(0.985, 48, 48),
          new THREE.MeshBasicMaterial({ color: 0xf0f4ff, transparent: true, opacity: 0.9 })
        ));

        function ring(r, y, color, op) {
          var pts = [];
          for (var i = 0; i <= 128; i++) {
            var a = (i / 128) * Math.PI * 2;
            pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
          }
          var g = new THREE.BufferGeometry().setFromPoints(pts);
          return new THREE.Line(g, new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: op }));
        }
        for (var lat = -75; lat <= 75; lat += 15)
          world.add(ring(Math.cos(lat * Math.PI / 180), Math.sin(lat * Math.PI / 180), BLUE, lat === 0 ? 0.4 : 0.22));
        for (var lon = 0; lon < 180; lon += 15) {
          var g2 = new THREE.BufferGeometry();
          var pts2 = [];
          for (var i2 = 0; i2 <= 128; i2++) {
            var a2 = (i2 / 128) * Math.PI * 2;
            pts2.push(new THREE.Vector3(Math.cos(a2), Math.sin(a2), 0));
          }
          g2.setFromPoints(pts2);
          var circle = new THREE.Line(g2, new THREE.LineBasicMaterial({ color: BLUE, transparent: true, opacity: 0.2 }));
          circle.rotation.y = (lon * Math.PI) / 180;
          world.add(circle);
        }
        var atmo = new THREE.Mesh(
          new THREE.SphereGeometry(1.02, 32, 32),
          new THREE.MeshBasicMaterial({ color: 0x8aa4ff, transparent: true, opacity: 0.1, side: THREE.BackSide })
        );
        scene.add(atmo);

        function ll(latD, lonD, r) {
          var phi = (90 - latD) * Math.PI / 180;
          var theta = (lonD + 180) * Math.PI / 180;
          return new THREE.Vector3(
            -r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta)
          );
        }

        /* 客户国家（首都坐标）+ 各国语言的"你好" */
        var C = [
          ["加拿大","Canada",56.1,-106.3,"Hello"],["美国","USA",39.8,-98.6,"Hello"],["墨西哥","Mexico",23.6,-102.5,"Hola"],
          ["哥斯达黎加","Costa Rica",9.75,-83.75,"Hola"],["委内瑞拉","Venezuela",6.42,-66.59,"Hola"],["秘鲁","Peru",-9.19,-75.02,"Hola"],
          ["巴西","Brazil",-14.24,-51.92,"Olá"],["巴拉圭","Paraguay",-23.44,-58.44,"Olá"],["乌拉圭","Uruguay",-32.52,-55.77,"Hola"],
          ["阿根廷","Argentina",-38.42,-63.62,"Hola"],["俄罗斯","Russia",61.52,90.0,"Привет"],["白俄罗斯","Belarus",53.71,27.95,"Прывітанне"],
          ["波兰","Poland",51.92,19.15,"Cześć"],["乌克兰","Ukraine",48.38,31.17,"Привіт"],["乌兹别克斯坦","Uzbekistan",41.38,64.59,"Salom"],
          ["哈萨克斯坦","Kazakhstan",48.02,66.92,"Сәлем"],["约旦","Jordan",30.59,36.24,"مرحبا"],["土耳其","Turkey",38.96,35.24,"Merhaba"],
          ["以色列","Israel",31.05,34.85,"Shalom"],["伊拉克","Iraq",33.22,43.68,"مرحبا"],["埃及","Egypt",26.82,30.8,"مرحبا"],
          ["沙特","Saudi Arabia",23.89,45.08,"مرحبا"],["阿联酋","UAE",23.42,53.85,"مرحبا"],["卡塔尔","Qatar",25.35,51.18,"مرحبا"],
          ["巴林","Bahrain",25.93,50.64,"مرحبا"],["伊朗","Iran",32.43,53.69,"سلام"],["阿富汗","Afghanistan",33.94,67.71,"Salam"],
          ["巴基斯坦","Pakistan",30.38,69.35,"Salam"],["印度","India",20.59,78.96,"नमस्ते"],["孟加拉","Bangladesh",23.68,90.36,"নমস্কার"],
          ["缅甸","Myanmar",21.91,95.96,"မင်္ဂလာပါ"],["泰国","Thailand",15.87,100.99,"สวัสดี"],["越南","Vietnam",14.06,108.28,"Xin chào"],
          ["马来西亚","Malaysia",4.21,101.98,"Selamat"],["印尼","Indonesia",-0.79,113.92,"Halo"],["尼日利亚","Nigeria",9.08,8.68,"Sannu"],
          ["埃塞俄比亚","Ethiopia",9.15,40.49,"ሰላም"],["肯尼亚","Kenya",-0.02,37.91,"Jambo"],["南非","South Africa",-30.56,22.94,"Sawubona"],
          ["阿尔及利亚","Algeria",28.03,1.66,"Salam"],["韩国","Korea",35.91,127.77,"안녕하세요"],["日本","Japan",36.2,138.25,"こんにちは"],
          ["斐济","Fiji",-17.71,178.07,"Bula"],
          ["中国","China",31.23,121.47,"你好"]   // 反馈#121：总部标注直接写"中国"，与其他国家同款式（无金色）
        ];

        // 菱形光点 + 国家名标签（反馈#117：国家名标注；反馈#121：全部同款式样）
        var markers = [];
        function addDiamond(lat, lon, color, nameZh, nameEn) {
          var m = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.032, 0),
            new THREE.MeshBasicMaterial({ color: color })
          );
          m.position.copy(ll(lat, lon, 1.01));
          m.lookAt(0, 0, 0);
          world.add(m);
          var lab = document.createElement("div");
          lab.className = "cgreet";
          lab.textContent = L(nameZh, nameEn);
          labelsBox.appendChild(lab);
          markers.push({ mesh: m, lab: lab, zh: nameZh, en: nameEn });
        }
        C.forEach(function (c, i) { addDiamond(c[2], c[3], BLUE2, c[0], c[1]); });
        document.addEventListener("langchange", function () {
          markers.forEach(function (mk) { mk.lab.textContent = L(mk.zh, mk.en); });
        });

        /* 反馈#117/#120：球体贴世界地图。数据优先用页面内嵌的 window.__WORLD_LAND（离线可用），
           没有再尝试 fetch。等距圆柱投影与 ll() 坐标完全一致 */
        function drawWorldLand(geo) {
          var cv = document.createElement("canvas");
          cv.width = 2048; cv.height = 1024;
          var cx = cv.getContext("2d");
          cx.fillStyle = "#dfe7fd";                       // 海洋浅蓝
          cx.fillRect(0, 0, cv.width, cv.height);
          cx.fillStyle = "#b4c5ef";                       // 陆地（较深，保证可见）
          cx.strokeStyle = "#8aa3dd"; cx.lineWidth = 2.5; // 海岸线
          geo.polys.forEach(function (poly) {
            cx.beginPath();
            poly.forEach(function (ring) {
              ring.forEach(function (p, i) {
                var x = (p[0] + 180) / 360 * cv.width;
                var y = (90 - p[1]) / 180 * cv.height;
                if (i === 0) cx.moveTo(x, y); else cx.lineTo(x, y);
              });
              cx.closePath();
            });
            cx.fill("evenodd"); cx.stroke();
          });
          var tex = new THREE.CanvasTexture(cv);
          /* 反馈#125：保持 flipY 默认值 true —— three.js 球面 UV 的 v=1 在北极，
             flipY=true 时 v=1 采样图片顶部行，与画布"北在上"的绘制方向一致（之前设 false 导致南北颠倒） */
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
          var sph = world.children[0];
          sph.material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.96 });
        }
        if (window.__WORLD_LAND) {
          try { drawWorldLand(window.__WORLD_LAND); } catch (e) {}
        } else {
          fetch("assets/world_land.json").then(function (r) { return r.json(); })
            .then(drawWorldLand)
            .catch(function (e) { /* 地图数据不可用时保持素色球 */ });
        }

        world.rotation.y = 4.4;
        world.rotation.z = 0.25;

        // 反馈#135：昼夜循环 — 整页夜幕 + 星空；地球每自转一圈渐入黑夜，再转一圈回到白天
        var nightVeil = document.createElement("div");
        nightVeil.className = "night-veil";
        var starBox = document.createElement("div");
        starBox.className = "night-stars";
        for (var si = 0; si < 110; si++) {
          var st = document.createElement("i");
          st.className = "st" + (si % 9 === 0 ? " g" : si % 7 === 0 ? " b" : "");
          var ss = (1 + Math.random() * 1.8).toFixed(1);
          st.style.cssText = "left:" + (Math.random() * 100).toFixed(2) + "%;top:" + (Math.random() * 100).toFixed(2) +
            "%;width:" + ss + "px;height:" + ss + "px;animation-duration:" + (1.8 + Math.random() * 2.6).toFixed(2) +
            "s;animation-delay:" + (Math.random() * 3).toFixed(2) + "s";
          starBox.appendChild(st);
        }
        var slideEl = canvas.closest("section.slide");
        slideEl.appendChild(nightVeil);
        slideEl.appendChild(starBox);
        var rot0 = world.rotation.y;
        /* 反馈#136：球体夜间变暗 — 贴图颜色乘白→深蓝黑，蓝色经纬线与光点在暗球上更突出 */
        var sphMesh = world.children[0];
        var dayCol = new THREE.Color(0xffffff), nightCol = new THREE.Color(0x080c18); // 反馈#139：夜晚更暗
        /* 反馈#139：夜半球城市灯光 — 全球主要城市群暖光点，只在夜晚浮现（加法混合发亮） */
        var CITY_XY = [[39.9,116.4],[31.23,121.47],[23.13,113.26],[22.55,114.1],[30.57,104.07],[34.34,108.94],[30.59,114.3],[22.32,114.17],[25.03,121.57],[37.57,126.98],[35.18,129.07],[35.68,139.69],[34.69,135.5],[35.18,136.9],[43.06,141.35],[47.89,106.91],[21.03,105.85],[10.82,106.63],[13.76,100.5],[18.79,98.98],[16.87,96.2],[3.14,101.69],[1.35,103.82],[-6.21,106.85],[-7.25,112.75],[14.6,120.98],[10.32,123.9],[23.81,90.41],[22.36,91.78],[22.57,88.36],[19.08,72.88],[28.61,77.21],[12.97,77.59],[13.08,80.27],[17.39,78.49],[24.86,67.01],[31.55,74.34],[33.68,73.05],[34.56,69.21],[6.93,79.86],[27.72,85.32],[41.3,69.24],[43.24,76.89],[51.17,71.45],[42.87,74.59],[38.56,68.79],[37.96,58.33],[40.41,49.87],[41.72,44.79],[40.18,44.51],[35.69,51.39],[36.3,59.61],[33.31,44.36],[30.51,47.81],[24.71,46.68],[21.49,39.19],[25.2,55.27],[24.45,54.38],[25.29,51.53],[26.23,50.59],[29.38,47.99],[31.95,35.93],[33.51,36.29],[33.89,35.5],[31.77,35.21],[32.08,34.78],[41.01,28.98],[39.93,32.86],[38.42,27.14],[55.76,37.62],[59.93,30.34],[55.03,82.92],[56.84,60.65],[55.8,49.11],[43.12,131.89],[50.45,30.52],[53.9,27.57],[52.23,21.01],[50.06,19.94],[54.69,25.28],[56.95,24.11],[59.44,24.75],[60.17,24.94],[59.33,18.07],[57.71,11.97],[59.91,10.75],[55.68,12.57],[52.52,13.4],[48.14,11.58],[53.55,9.99],[50.11,8.68],[52.37,4.9],[50.85,4.35],[48.86,2.35],[45.76,4.84],[43.3,5.37],[40.42,-3.7],[41.39,2.17],[38.72,-9.14],[41.15,-8.61],[53.35,-6.26],[51.51,-0.13],[53.48,-2.24],[55.95,-3.19],[48.21,16.37],[50.08,14.44],[47.5,19.04],[44.43,26.1],[42.7,23.32],[44.79,20.45],[45.81,15.98],[37.98,23.73],[41.9,12.5],[45.46,9.19],[40.85,14.27],[47.37,8.54],[46.2,6.14],[41.33,19.82],[40.71,-74.01],[42.36,-71.06],[38.9,-77.04],[25.76,-80.19],[33.75,-84.39],[41.88,-87.63],[29.76,-95.37],[32.78,-96.8],[39.74,-104.99],[34.05,-118.24],[37.77,-122.42],[47.61,-122.33],[36.17,-115.14],[43.65,-79.38],[45.5,-73.57],[49.28,-123.12],[19.43,-99.13],[20.66,-103.35],[25.67,-100.31],[23.11,-82.37],[14.63,-90.51],[13.69,-89.22],[8.98,-79.52],[4.71,-74.07],[10.49,-66.88],[-0.18,-78.47],[-12.05,-77.04],[-16.5,-68.15],[-33.45,-70.67],[-34.6,-58.38],[-31.42,-64.18],[-34.9,-56.16],[-25.28,-57.63],[-15.79,-47.88],[-23.55,-46.63],[-22.91,-43.17],[-19.92,-43.94],[-12.97,-38.5],[-8.05,-34.9],[6.52,3.38],[9.06,7.49],[5.6,-0.19],[5.36,-4.01],[14.72,-17.47],[33.57,-7.59],[36.75,3.06],[36.81,10.18],[30.04,31.24],[31.2,29.92],[15.5,32.56],[9.03,38.74],[-1.29,36.82],[0.35,32.58],[-6.79,39.21],[-4.44,15.27],[-8.84,13.23],[-26.2,28.05],[-33.92,18.42],[-29.86,31.02],[-17.83,31.05],[-15.39,28.32],[-18.88,47.51],[-25.97,32.57],[-33.87,151.21],[-37.81,144.96],[-27.47,153.03],[-31.95,115.86],[-34.93,138.6],[-36.85,174.76],[-41.29,174.78],[-18.14,178.44],[-9.44,147.18],[21.31,-157.86],[61.22,-149.9],[64.15,-21.94]];
        /* 反馈#140：灯光细密化 — 每座城市散布多个微光点（幂次偏心聚簇），近城心更密，夜里如真实城市群 */
        function buildCityLights(offset, size, per) {
          var pos = [];
          var sd = 20270 + offset;                                 // 固定种子：每次刷新灯群形状一致
          function rnd() { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; }
          for (var i = offset; i < CITY_XY.length; i += 2) {
            var clat = CITY_XY[i][0], clon = CITY_XY[i][1];
            for (var j = 0; j < per; j++) {
              var a = rnd() * Math.PI * 2;
              var r = Math.pow(rnd(), 1.7) * 2.4;                  // 群内散布 0~2.4°，偏向中心
              var v = ll(clat + Math.sin(a) * r * 0.75, clon + Math.cos(a) * r, 1.005 + rnd() * 0.005);
              pos.push(v.x, v.y, v.z);
            }
          }
          var g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          var m = new THREE.PointsMaterial({ color: 0xffd27a, size: size, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
          world.add(new THREE.Points(g, m));
          return m;
        }
        /* 反馈#141：卫星夜景灯光 — NASA Black Marble 2012 真实灯群贴在球面（加法混合），
           灯随大陆转到哪亮到哪（贴球面天然跟随球缘出现，不再"正对才亮"），完整覆盖全球城市群 */
        var cityNightMesh = null;
        if (window.__CITY_NIGHT_IMG) {
          var nlImg = new Image();
          nlImg.onload = function () {
            var cv = document.createElement("canvas");
            cv.width = 2048; cv.height = 1024;
            var cx = cv.getContext("2d");
            cx.drawImage(nlImg, 0, 0, cv.width, cv.height);
            cx.globalCompositeOperation = "lighter";
            cx.globalAlpha = 0.55; cx.drawImage(nlImg, 0, 0, cv.width, cv.height); // 二次叠加：灯群更亮更细腻
            cx.globalAlpha = 1;
            var tex = new THREE.CanvasTexture(cv);
            tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
            cityNightMesh = new THREE.Mesh(
              new THREE.SphereGeometry(1.002, 64, 48),
              new THREE.MeshBasicMaterial({ map: tex, color: 0xffd2a2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
            );
            world.add(cityNightMesh);
          };
          nlImg.src = window.__CITY_NIGHT_IMG;
        }
        if (!window.__CITY_NIGHT_IMG) {  // 无夜景图时的兜底：城市坐标散点灯
          var cityMatA = buildCityLights(0, 0.009, 15), cityMatB = buildCityLights(1, 0.018, 6);
        }

        function resize() {
          var rect = wrap.getBoundingClientRect();
          var size = Math.min(rect.width, rect.height, window.innerHeight * 0.6);
          size = Math.max(260, size);
          var px = size * Math.min(window.devicePixelRatio || 1, 2);
          canvas.style.width = size + "px";
          canvas.style.height = size + "px";
          canvas.width = px; canvas.height = px;
          renderer.setSize(size, size, false);
          camera.aspect = 1;
          camera.updateProjectionMatrix();
        }
        resize();
        window.addEventListener("resize", function () { resize(); });

        // 拖拽 + 自动旋转
        var dragging = false, lastX = 0, lastY = 0, idleAt = 0, velY = 0.005, spin = 0.005; // 反馈#141：降速一半——国家标签随球移动不再太快
        canvas.addEventListener("pointerdown", function (e) {
          dragging = true; lastX = e.clientX; lastY = e.clientY;
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });
        canvas.addEventListener("pointermove", function (e) {
          if (!dragging) return;
          var dx = e.clientX - lastX, dy = e.clientY - lastY;
          lastX = e.clientX; lastY = e.clientY;
          world.rotation.y += dx * 0.005;
          world.rotation.z = Math.max(-0.8, Math.min(0.8, world.rotation.z + dy * 0.004));
          velY = dx * 0.005;
          idleAt = performance.now();
        });
        function endDrag() { dragging = false; idleAt = performance.now(); }
        canvas.addEventListener("pointerup", endDrag);
        canvas.addEventListener("pointercancel", endDrag);

        var t0 = performance.now();
        function sm3(x) { return x * x * (3 - 2 * x); }   // smoothstep：过渡段用，避免硬切
        function loop(now) {
          requestAnimationFrame(loop);
          if (self.page !== 47 || document.hidden) return;
          var t = (now - t0) / 1000;
          if (!dragging) {
            world.rotation.y += (now - idleAt > 1200) ? spin : velY;
            velY += (spin - velY) * 0.03;
          }
          /* 反馈#141：昼夜相位改为按时间推进（周期=恰好两圈自转时长），与放慢后的自转解耦：
             白天/夜晚各停 40%，黎明/黄昏过渡各 10%；自转慢了但昼夜节奏不变 */
          var cycleSec = 4 * Math.PI / (spin * 60);
          var ph = (((now - t0) / 1000) % cycleSec) / cycleSec;
          var dN = ph < 0.40 ? 0
                 : ph < 0.50 ? sm3((ph - 0.40) / 0.10)      // 黎明入夜
                 : ph < 0.90 ? 1                            // 深夜停留
                 : 1 - sm3((ph - 0.90) / 0.10);             // 黄昏回昼
          nightVeil.style.opacity = (1 * dN).toFixed(3);
          if (sphMesh && sphMesh.material) sphMesh.material.color.copy(dayCol).lerp(nightCol, dN);
          if (cityNightMesh) cityNightMesh.material.opacity = 0.95 * dN;  // 卫星灯群随夜色浮现
          if (cityMatA) { cityMatA.opacity = 0.9 * dN; cityMatB.opacity = dN; }  // 兜底散点灯
          starBox.style.opacity = dN.toFixed(3);
          var isNight = dN > 0.5;
          slideEl.classList.toggle("night-mode", isNight);
          document.body.classList.toggle("p47-night", isNight);           // 顶栏/页框同步翻色
          var logoImg = document.getElementById("brandLogo");
          if (logoImg) logoImg.src = isNight ? "assets/炫德白logo.png" : "assets/炫德原logo.png"; // 深夜换白 logo（离开本页时 main.js 会按页面重置）
          markers.forEach(function (mk, i) {
            var s = 1 + Math.sin(t * 2 + i * 0.7) * 0.22;
            mk.mesh.scale.setScalar(s);
            var v = mk.mesh.position.clone().applyMatrix4(world.matrixWorld);
            var facing = v.z > 0.18;
            v.project(camera);
            var rect = wrap.getBoundingClientRect();
            var x = (v.x * 0.5 + 0.5) * rect.width;
            var y = (-v.y * 0.5 + 0.5) * rect.height;
            mk.lab.style.left = x + "px";
            mk.lab.style.top = y + "px";
            mk.lab.classList.toggle("hidden", !facing);
          });
          renderer.render(scene, camera);
        }
        requestAnimationFrame(loop);
        this.page = activePage;
        if (window.__xdDebug) window.__xdDebug.clientGlobe = { markers: markers, world: world, camera: camera, canvas: canvas };
      } catch (err) { /* WebGL 不可用时静默降级 */ }
    }
  };



  /* ============================================================
   * 模块 5：P8 组织架构 — three.js 立体椭圆球体线框（反馈#59）
   *  组织节点布于椭球面，球面样条连线，可拖拽旋转
   * ============================================================ */
  var org3d = {
    page: 1, inited: false,
    ensure: function () { if (!this.inited) { this.inited = true; this.init(); } },
    init: function () {
      if (!window.THREE) return;
      var canvas = document.getElementById("org3d");
      if (!canvas) return;
      var wrap = canvas.parentElement;
      var labelsBox = document.getElementById("org3dLabels");
      var self = this;
      try {
        var RX = 2.5, RY = 2.15, RZ = 1.9;   // 钻石三轴（纵向加高、纵深加深，前后两层利用）
        var KR = 0.9;                       // 对内核心层半径（经营企划/经营管理及财务、人力、研发、市场均置于内部）
        var INDIGO = 0x2b3aa0, BRAND = 0x4a66e8, BLUE_SOFT = 0x8aa4ff, GOLD = 0xc9a55a;
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
        camera.position.set(0, 0, 6.4);
        var world = new THREE.Group();
        scene.add(world);
        var DEG = Math.PI / 180;

        // 椭球坐标：球面均匀分布，避免轮廓收口挤压高纬标签（lon 0 朝向镜头）
        function ep(latD, lonD, k) {
          var phi = (90 - latD) * DEG, th = lonD * DEG, s = k || 1;
          return new THREE.Vector3(
            RX * s * Math.sin(phi) * Math.sin(th),
            RY * s * Math.cos(phi),
            RZ * s * Math.sin(phi) * Math.cos(th)
          );
        }
        function ellipse(pts, color, op) {
          var g = new THREE.BufferGeometry().setFromPoints(pts);
          return new THREE.Line(g, new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: op }));
        }

        // —— 精细线框：纬线 + 经线 ——
        for (var lat = -75; lat <= 75; lat += 15) {
          var pts = [];
          for (var i = 0; i <= 128; i++) {
            var a = i / 128 * 360;
            pts.push(ep(lat, a));
          }
          world.add(ellipse(pts, BRAND, lat === 0 ? 0.5 : 0.24));
        }
        for (var lon = 0; lon < 360; lon += 15) {
          var pts2 = [];
          for (var j = 0; j <= 96; j++) {
            var b = -90 + j / 96 * 180;
            pts2.push(ep(b, lon));
          }
          world.add(ellipse(pts2, INDIGO, lon % 45 === 0 ? 0.3 : 0.18));
        }
        // 赤道金色描边
        (function () {
          var pts3 = [];
          for (var k = 0; k <= 160; k++) pts3.push(ep(0, k / 160 * 360));
          world.add(ellipse(pts3, GOLD, 0.55));
        })();

        // —— 对内核心层：半透明球形内壳 + 淡色内部线框，承托对内部门 ——
        (function () {
          var core = new THREE.Mesh(
            new THREE.SphereGeometry(RX * KR, 36, 24),
            new THREE.MeshBasicMaterial({ color: 0x4a66e8, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide })
          );
          core.scale.z = RZ / RX;
          core.scale.y = RY / RX;
          world.add(core);
          for (var il = -40; il <= 40; il += 40) {
            var ip = [];
            for (var i3 = 0; i3 <= 96; i3++) ip.push(ep(il, i3 / 96 * 360, KR));
            world.add(ellipse(ip, 0x5fd4ff, 0.16));
          }
          for (var io = 0; io < 180; io += 45) {
            var ip2 = [];
            for (var j3 = 0; j3 <= 72; j3++) ip2.push(ep(-90 + j3 / 72 * 180, io, KR));
            world.add(ellipse(ip2, 0x5fd4ff, 0.12));
          }
        })();

        // —— 组织节点 ——（英文按英文版官方架构图，中文按中文版全名；inner=对内部门，置于球体内部）
        var NODES = [
          { id: "sau",  zh: "费用中心 SAU", en: "Expense Center SAU", lat: 82, lon: 0, t: "hq" },
          { id: "qd1",  zh: "经营企划部", en: "Operation and Planning Department", lat: 44, lon: -30, t: "dept", inner: true },
          { id: "qd2",  zh: "经营管理部", en: "Management Department", lat: 44, lon: 30, t: "dept", inner: true },
          { id: "f1",   zh: "财务", en: "Finance", lat: 22, lon: -56, t: "sub", inner: true },
          { id: "f2",   zh: "人力", en: "Human Resource", lat: 20, lon: -18, t: "sub", inner: true },
          { id: "f3",   zh: "研发中心", en: "R & D Center", lat: 20, lon: 14, t: "sub", inner: true },
          { id: "f4",   zh: "市场、信息", en: "Marketing", lat: 20, lon: 48, t: "sub", inner: true },
          { id: "sideL", zh: "常州兴炫德新能源制造", en: "Changzhou Shineworld Industry Co., Ltd", lat: 54, lon: -78, t: "dept" , g: "side" },
          { id: "sideR", zh: "埃及跨境电商仓储和物流中心", en: "Changzhou Shineworld Intelligent Manufacturing Technology Co., Ltd", lat: 54, lon: 78, t: "dept" , g: "side" },
          { id: "sbu1", zh: "上海兴炫德利润中心 SBU-1", en: "Shanghai Shineworld Profit Center SBU-1", lat: 14, lon: -72, t: "sbu" , g: "s1" },
          { id: "sbu2", zh: "上海兴炫德利润中心 SBU-2", en: "Shanghai Shineworld Profit Center SBU-2", lat: 6, lon: -26, t: "sbu" , g: "s1" },
          { id: "sbu3", zh: "兴炫德智能制造利润中心 SBU-3", en: "Changzhou Shineworld Profit Center SBU-3", lat: 0, lon: 4, t: "sbu" , g: "s3" },
          { id: "sbu4", zh: "炫德跨境电商利润中心 SBU-4", en: "Shineworld E-commerce Profit Center SBU-4", lat: 0, lon: 52, t: "sbu" , g: "s4" },
          { id: "p1",   zh: "项目中心 P1", en: "Project Center P1", lat: -2, lon: -52, t: "sub" , g: "s1" },
          { id: "p1b",  zh: "业务支持", en: "Business Support", lat: -6, lon: -72, t: "sub" , g: "s1" },
          { id: "p1a",  zh: "项目", en: "Project", lat: -16, lon: -64, t: "sub" , g: "s1" },
          { id: "p1c",  zh: "设备", en: "Machine", lat: -18, lon: -38, t: "sub" , g: "s1" },
          { id: "p2",   zh: "采购中心 P2", en: "Procurement P2", lat: -14, lon: -16, t: "sub" , g: "s1" },
          { id: "p3a",  zh: "生产 · 技术中心", en: "Production & Tech Center", lat: -14, lon: 14, t: "sub" , g: "s3" },
          { id: "p3b",  zh: "物流 · 品管 · 售后", en: "Logistics · QC & After-sales", lat: -22, lon: 34, t: "sub" , g: "s3" },
          { id: "p3c",  zh: "出纳 · 行政", en: "Cashier · Administration", lat: -28, lon: 56, t: "sub" , g: "s3" },
          { id: "p4",   zh: "标准设备 · 新能源 · 材料", en: "Std. Equipment · New Energy · Materials", lat: -14, lon: 72, t: "sub" , g: "s4" }
        ];
        var EDGES = [
          ["sau", "qd1"], ["sau", "qd2"], ["qd1", "f1"], ["qd1", "f2"], ["qd2", "f3"], ["qd2", "f4"],
          ["sau", "sideL"], ["sau", "sideR"],
          ["sau", "sbu1"], ["sau", "sbu2"], ["sau", "sbu3"], ["sau", "sbu4"],
          ["sbu1", "p1"], ["sbu1", "p1b"], ["p1", "p1a"], ["p1", "p1c"], ["sbu2", "p2"],
          ["sbu3", "p3a"], ["sbu3", "p3b"], ["sbu3", "p3c"], ["sbu4", "p4"]
        ];
        var byId = {};
        NODES.forEach(function (n) { byId[n.id] = n; });
        // 分支主题色：同一干支向下延伸共用同一主题色，便于分辨层次
        var GC = { s1: 0x4a66e8, s3: 0x1fb5a6, s4: 0x8a5cf0, side: 0x2e9e5b };

        // 钻石面路径连线（父→子沿钻石切面走：slerp 方向 + 逐点按钻石轮廓落位）
        function surfArc(p1, p2, n) {
          var u = p1.clone().normalize(), v = p2.clone().normalize();
          var om = Math.acos(Math.max(-1, Math.min(1, u.dot(v))));
          var pts = [];
          for (var i = 0; i <= n; i++) {
            var t = i / n, d;
            if (om < 1e-6) { d = u.clone(); }
            else {
              var s1 = Math.sin((1 - t) * om) / Math.sin(om);
              var s2 = Math.sin(t * om) / Math.sin(om);
              d = u.clone().multiplyScalar(s1).add(v.clone().multiplyScalar(s2)).normalize();
            }
            var latD = 90 - Math.acos(Math.max(-1, Math.min(1, d.y))) / DEG;
            var lonD = Math.atan2(d.x, d.z) / DEG;
            pts.push(ep(latD, lonD, 1.01));
          }
          return pts;
        }
        EDGES.forEach(function (e2) {
          var a = byId[e2[0]], b = byId[e2[1]];
          if (!a || !b) return;
          if (a.inner || b.inner) {
            // 对内部门连线：实心点→球面点做向外辐射的虚线，区别于表面实线
            var pa = ep(a.lat, a.lon, a.inner ? KR : 1.004);
            var pb = ep(b.lat, b.lon, b.inner ? KR : 1.004);
            var ipts = [];
            for (var i2 = 0; i2 <= 24; i2++) {
              var t2 = i2 / 24;
              var pp = pa.clone().lerp(pb, t2);
              pp.add(pp.clone().normalize().multiplyScalar(Math.sin(t2 * Math.PI) * 0.1));
              ipts.push(pp);
            }
            var lg = new THREE.BufferGeometry().setFromPoints(ipts);
            var ll = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: 0x5fd4ff, dashSize: 0.07, gapSize: 0.045, transparent: true, opacity: 0.85 }));
            ll.computeLineDistances();
            world.add(ll);
          } else {
            world.add(ellipse(surfArc(ep(a.lat, a.lon), ep(b.lat, b.lon), 32), GC[b.g] || BRAND, 0.8));
          }
        });

        // 节点光点 + HTML 标签（data-zh/en 让 applyLang 自动切换）
        var nodes = [];
        NODES.forEach(function (n, i) {
          var color = n.t === "hq" ? GOLD : n.inner ? 0x5fd4ff : (GC[n.g] || (n.t === "sbu" ? BRAND : n.t === "dept" ? 0x6f8cff : BLUE_SOFT));
          var size = n.t === "hq" ? 0.055 : n.inner ? 0.05 : n.t === "sbu" || n.t === "dept" ? 0.042 : 0.03;
          var m = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 12), new THREE.MeshBasicMaterial({ color: color }));
          var p = ep(n.lat, n.lon, n.inner ? KR : 1.01);
          m.position.copy(p);
          world.add(m);
          if (n.t === "hq") {
            var halo = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.115, 32),
              new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
            halo.position.copy(p); halo.lookAt(0, 0, 0);
            world.add(halo);
          }
          var lab = document.createElement("div");
          lab.className = "org3d-label " + n.t + (n.g ? " g-" + n.g : "") + (n.inner ? " inner" : "");
          lab.setAttribute("data-zh", n.zh);
          lab.setAttribute("data-en", n.en);
          lab.textContent = L(n.zh, n.en);
          labelsBox.appendChild(lab);
          nodes.push({ mesh: m, data: n, lab: lab, idx: i });
        });

        // 顶/底小钻石装饰（呼应 LOGO 四角钻石造型）
        var capT = document.createElement("div"); capT.className = "org3d-cap cap-top"; labelsBox.appendChild(capT);
        var capB = document.createElement("div"); capB.className = "org3d-cap cap-bot"; labelsBox.appendChild(capB);
        var capPT = ep(90, 0, 1.07), capPB = ep(-90, 0, 1.03);

        world.rotation.x = 0.06;
        world.position.y = 0.18; // 模型在页面内容区垂直居中

        function resize() {
          var r = wrap.getBoundingClientRect();
          if (r.width < 10 || r.height < 10) return;
          var px = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = r.width * px; canvas.height = r.height * px;
          renderer.setSize(r.width, r.height, false);
          camera.aspect = r.width / r.height;
          camera.updateProjectionMatrix();
        }
        resize();
        window.addEventListener("resize", resize);

        // 拖拽旋转（组织架构默认静止，避免节点转到背面）
        var dragging = false, lastX = 0, lastY = 0, velY = 0, spin = 0, idleAt = 0;
        canvas.addEventListener("pointerdown", function (e) {
          dragging = true; lastX = e.clientX; lastY = e.clientY;
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });
        canvas.addEventListener("pointermove", function (e) {
          if (!dragging) return;
          var dx = e.clientX - lastX, dy = e.clientY - lastY;
          lastX = e.clientX; lastY = e.clientY;
          world.rotation.y += dx * 0.005;
          world.rotation.x = Math.max(-0.6, Math.min(0.6, world.rotation.x + dy * 0.004));
          velY = dx * 0.005;
          idleAt = performance.now();
        });
        function endDrag() { dragging = false; idleAt = performance.now(); }
        canvas.addEventListener("pointerup", endDrag);
        canvas.addEventListener("pointercancel", endDrag);

        var t0 = performance.now();
        function loop(now) {
          requestAnimationFrame(loop);
          if (self.page !== 7 || document.hidden) return;
          var t = (now - t0) / 1000;
          if (!dragging) {
            world.rotation.y += (now - idleAt > 1500) ? spin : velY;
            velY += (spin - velY) * 0.03;
          }
          nodes.forEach(function (nd, i) {
            var s = 1 + Math.sin(t * 2 + i * 0.7) * 0.18;
            nd.mesh.scale.setScalar(s);
            var v = nd.mesh.position.clone().applyMatrix4(world.matrixWorld);
            var facing = v.z > 0.1;
            v.project(camera);
            var r = wrap.getBoundingClientRect();
            nd.lab.style.left = ((v.x * 0.5 + 0.5) * r.width) + "px";
            nd.lab.style.top = ((-v.y * 0.5 + 0.5) * r.height) + "px";
            nd.lab.classList.toggle("dim", !facing);
          });
          [ [capT, capPT], [capB, capPB] ].forEach(function (c) {
            var v = c[1].clone().applyMatrix4(world.matrixWorld);
            v.project(camera);
            var rc = wrap.getBoundingClientRect();
            c[0].style.left = ((v.x * 0.5 + 0.5) * rc.width) + "px";
            c[0].style.top = ((-v.y * 0.5 + 0.5) * rc.height) + "px";
          });
          renderer.render(scene, camera);
        }
        requestAnimationFrame(loop);
        this.page = 7;
        if (window.__xdDebug) window.__xdDebug.org3d = { world: world, camera: camera, canvas: canvas };
      } catch (err) { /* WebGL 不可用时静默降级 */ }
    }
  };

  /* ============================================================
   * 模块 6：尾页背景钻石线框（反馈#102/#103：与 P7 组织架构同款
   *  超八面体钻石——尖角在上/下/左/右，曲面内凹；自动旋转，无文字）
   * ============================================================ */
  var endDia = {
    inited: false,
    ensure: function () { if (!this.inited) { this.inited = true; this.init(); } },
    init: function () {
      if (!window.THREE) return;
      var canvas = document.getElementById("endDiamond");
      if (!canvas) return;
      try {
        var BRIGHT = 0x7e97ff, MID = 0x5a78ff, GOLD = 0xd8b76a;   // 反馈#104：整体调亮
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
        camera.position.set(0, 0, 7.2);
        var world = new THREE.Group();
        world.rotation.x = 0.06;
        scene.add(world);
        var DEG = Math.PI / 180;

        // 与 P7 组织架构同源的钻石坐标：三轴 + 超八面体指数（P 越小菱角越尖）
        var A = 2.5, B = 2.15, C = 1.9, P = 1.22;
        function dp(latD, lonD, k) {
          var phi = (90 - latD) * DEG, th = lonD * DEG, s = k || 1;
          var dx = Math.sin(phi) * Math.sin(th), dy = Math.cos(phi), dz = Math.sin(phi) * Math.cos(th);
          var f = Math.pow(
            Math.pow(Math.abs(dx) / A, P) + Math.pow(Math.abs(dy) / B, P) + Math.pow(Math.abs(dz) / C, P),
            -1 / P
          );
          return new THREE.Vector3(dx * f * s, dy * f * s, dz * f * s);
        }
        function ellipse(pts, color, op) {
          var g = new THREE.BufferGeometry().setFromPoints(pts);
          return new THREE.Line(g, new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: op }));
        }
        // 纬线（细）
        for (var lat = -80; lat <= 80; lat += 10) {
          var pts = [];
          for (var i = 0; i <= 128; i++) pts.push(dp(lat, i / 128 * 360));
          world.add(ellipse(pts, BRIGHT, lat === 0 ? 0.75 : 0.5));
        }
        // 经线（细，汇聚到上下尖角）
        for (var lon = 0; lon < 360; lon += 10) {
          var pts2 = [];
          for (var j = 0; j <= 96; j++) pts2.push(dp(-90 + j / 96 * 180, lon));
          world.add(ellipse(pts2, MID, lon % 30 === 0 ? 0.6 : 0.38));
        }
        // 中腰金色环（呼应 P8 钻石赤道金线）
        (function () {
          var pts3 = [];
          for (var k = 0; k <= 160; k++) pts3.push(dp(0, k / 160 * 360));
          world.add(ellipse(pts3, GOLD, 0.8));
        })();
        // 顶/底小钻石（LOGO 与 P7 页同款装饰）
        [B * 1.06, -(B * 1.03)].forEach(function (yy) {
          var mini = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.22, 0)),
            new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.9 })
          );
          mini.position.y = yy;
          world.add(mini);
        });
        // 内核钻石：缩小版，反向旋转，丰富层次（反馈#105）
        var core = new THREE.Group();
        for (var cl = -60; cl <= 60; cl += 30) {
          var cp = [];
          for (var ci = 0; ci <= 96; ci++) cp.push(dp(cl, ci / 96 * 360, 0.52));
          core.add(ellipse(cp, 0x9fb6ff, 0.4));
        }
        for (var co = 0; co < 360; co += 45) {
          var cp2 = [];
          for (var cj = 0; cj <= 72; cj++) cp2.push(dp(-90 + cj / 72 * 180, co, 0.52));
          core.add(ellipse(cp2, 0x5fd4ff, 0.28));
        }
        var coreEq = [];
        for (var ce = 0; ce <= 128; ce++) coreEq.push(dp(0, ce / 128 * 360, 0.52));
        core.add(ellipse(coreEq, GOLD, 0.55));
        world.add(core);
        // 环绕星点尘：钻石外围一圈微光粒子（反馈#105）
        var starGeo = new THREE.BufferGeometry();
        var starPos = [];
        for (var si = 0; si < 90; si++) {
          var sa = si / 90 * Math.PI * 2, sr = 3.4 + (si % 5) * 0.5;
          var sy = (Math.sin(si * 12.9898) * 43758.5453 % 1) * 2.4 - 1.2;
          starPos.push(Math.cos(sa) * sr, sy, Math.sin(sa) * sr);
        }
        starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
        var star = new THREE.Points(starGeo, new THREE.PointsMaterial({
          color: 0x9fb6ff, size: 0.045, transparent: true, opacity: 0.65, sizeAttenuation: true
        }));
        scene.add(star);

        function fit() {
          var w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
          if (w < 10 || h < 10) return;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        }
        fit();
        window.addEventListener("resize", fit);

        (function loop() {
          requestAnimationFrame(loop);
          if (!document.querySelector(".slide.end-page.active")) return;
          world.rotation.y += 0.0035;
          core.rotation.y -= 0.009;   // 内核反向旋转
          star.rotation.y += 0.0016;  // 星点缓移
          world.position.y = Math.sin(performance.now() * 0.0006) * 0.08;
          renderer.render(scene, camera);
        })();
      } catch (err) { /* WebGL 不可用时静默降级 */ }
    }
  };

  /* ---------- 启动 ---------- */
  function tickDate() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    var txt = d.getFullYear() + "." + p(d.getMonth() + 1) + "." + p(d.getDate()) +
      " · " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
    var el = document.getElementById("coverDate");
    if (el) el.textContent = txt;
    // 尾页与封面一样显示本地日期时间（反馈#96）
    var end = document.getElementById("endDate");
    if (end) end.textContent = txt;
  }

  function boot() {
    // 读取当前激活页
    var active = document.querySelector(".slide.active");
    if (active) activePage = parseInt(active.dataset.page || "1", 10) || 1;
    pageChanged();
    // 封面本地日期时间实时钟（标注反馈：获取本地日期时间）
    tickDate();
    setInterval(tickDate, 1000);
  }
  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();

// —— P7 组织架构图：手动左右拖拽平移（反馈#75） ——
function ocDragInit() {
  var el = document.querySelector(".ochart");
  if (!el || el.dataset.dragBound) return;
  el.dataset.dragBound = "1";
  function center() {
    if (el.scrollWidth > el.clientWidth + 1) {
      var d = (el.scrollWidth - el.clientWidth) / 2;
      // RTL 模式下 Chrome 的 scrollLeft 为负值区间，居中点取负
      el.scrollLeft = (document.documentElement.dir === "rtl") ? -d : d;
    }
  }
  center();
  window.addEventListener("resize", center);
  // 放映切换到本页时再居中一次（切页前 display:none 量不到宽度）
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (ens) {
      ens.forEach(function (x) { if (x.isIntersecting) center(); });
    }, { threshold: 0.25 }).observe(el);
  }
  var down = false, sx = 0, sl = 0;
  el.addEventListener("mousedown", function (e) {
    if (el.scrollWidth <= el.clientWidth + 1) return;
    down = true; sx = e.clientX; sl = el.scrollLeft;
    el.classList.add("oc-drag");
    e.preventDefault();
  });
  window.addEventListener("mousemove", function (e) {
    if (!down) return;
    el.scrollLeft = sl - (e.clientX - sx);
  });
  window.addEventListener("mouseup", function () { down = false; el.classList.remove("oc-drag"); });
  el.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sl = el.scrollLeft; }, { passive: true });
  el.addEventListener("touchmove", function (e) { el.scrollLeft = sl - (e.touches[0].clientX - sx); }, { passive: true });
}
if (document.readyState !== "loading") ocDragInit();
else document.addEventListener("DOMContentLoaded", ocDragInit);

// —— P54 微信公众号二维码弹窗：悬停显示 / 点击固定 / 点击外部或再次点击关闭（反馈#76） ——
function wechatPopInit() {
  var wrap = document.querySelector(".soc-wechat");
  if (!wrap || wrap.dataset.popBound) return;
  wrap.dataset.popBound = "1";
  var pop = wrap.querySelector(".wechat-pop");
  var btn = wrap.querySelector(".soc-wechat-btn");
  var pinned = false;
  function show() { pop.classList.add("show"); }
  function hide() { pop.classList.remove("show"); }
  wrap.addEventListener("mouseenter", show);            // 指着弹出
  wrap.addEventListener("mouseleave", function () {     // 鼠标离开：未固定则关闭
    if (!pinned) hide();
  });
  btn.addEventListener("click", function (e) {          // 点击：固定显示 / 再次点击关闭
    e.stopPropagation();
    pinned = !pinned;
    if (pinned) show(); else hide();
  });
  document.addEventListener("click", function (e) {     // 点击其他地方关闭
    if (pinned && !wrap.contains(e.target)) { pinned = false; hide(); }
  });
}
if (document.readyState !== "loading") wechatPopInit();
else document.addEventListener("DOMContentLoaded", wechatPopInit);

// —— 手机端顶栏「导览」下拉菜单：点击开合、点外部/选中后关闭（反馈#77） ——
function navMenuInit() {
  var wrap = document.getElementById("navWrap");
  var btn = document.getElementById("navToggle");
  if (!wrap || !btn || btn.dataset.menuBound) return;
  btn.dataset.menuBound = "1";
  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    wrap.classList.toggle("open");
  });
  wrap.querySelectorAll(".nav-item").forEach(function (it) {
    it.addEventListener("click", function () { wrap.classList.remove("open"); });
  });
  document.addEventListener("click", function (e) {
    if (!wrap.contains(e.target)) wrap.classList.remove("open");
  });
}
if (document.readyState !== "loading") navMenuInit();
else document.addEventListener("DOMContentLoaded", navMenuInit);

// —— 章节 04 联系栏：三卡垂直居中对齐左列内容块（04 → 社媒图标）的中心（反馈#91） ——
function contactAlignInit() {
  var inner = document.querySelector(".chapter-inner.has-contact");
  var slide = inner && inner.closest(".slide");
  var side = slide && slide.querySelector(".contact-side");
  var main = slide && slide.querySelector(".chapter-main");
  if (!slide || !side || !main || side.dataset.alignBound) return;
  side.dataset.alignBound = "1";
  var align = function () {
    var first = main.querySelector(".chapter-num-row");
    var last = main.querySelector(".social-row");
    var inner = slide.querySelector(".chapter-inner");
    if (!first || !last || !inner) return;
    // 仅桌面布局生效（手机端联系栏为文档流内静态定位）
    if (getComputedStyle(side).position !== "absolute") { side.style.top = ""; return; }
    var iR = inner.getBoundingClientRect();
    var top = first.getBoundingClientRect().top - iR.top;
    var bottom = last.getBoundingClientRect().bottom - iR.top;
    side.style.top = ((top + bottom) / 2) + "px";
  };
  // 入场动画（translateY，约 1.4s 结束）会短暂改变元素位置：分三次延迟校准覆盖动画全程
  var alignSoon = function () {
    [900, 1800, 3000].forEach(function (ms) {
      setTimeout(align, ms);
    });
  };
  alignSoon();
  window.addEventListener("resize", alignSoon);
  window.addEventListener("load", alignSoon);
  // 切换中英文后左列高度变化，重新对齐
  new MutationObserver(alignSoon).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  // 翻到本页时再校准一次（滑片激活前的测量可能不准）
  new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) alignSoon(); }); }).observe(slide);
}
if (document.readyState !== "loading") contactAlignInit();
else document.addEventListener("DOMContentLoaded", contactAlignInit);

/* 反馈#147：P52 展会回忆书架 — 点击书本弹出/收起照片（悬停由 CSS 处理，点击可钉住） */
(function () {
  function expoInit() {
    var shelf = document.querySelector(".book-shelf");
    if (!shelf || shelf.dataset.expoBound) return;
    shelf.dataset.expoBound = "1";
    shelf.addEventListener("click", function (e) {
      var bk = e.target.closest(".book");
      if (!bk || bk.classList.contains("ghost")) return;
      e.stopPropagation();
      var was = bk.classList.contains("open");
      shelf.querySelectorAll(".book.open").forEach(function (x) { x.classList.remove("open"); });
      if (!was) bk.classList.add("open");
    });
    document.addEventListener("click", function () {
      shelf.querySelectorAll(".book.open").forEach(function (x) { x.classList.remove("open"); });
    });
  }
  if (document.readyState !== "loading") expoInit();
  else document.addEventListener("DOMContentLoaded", expoInit);
})();
