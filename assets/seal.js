/* cowmc 域名封印自检：克隆站换域名、照搬旧页面或篡改封印都会自锁。
   客户端检查只负责"降噪"；真正的防线在服务端：Host 白名单 + Origin 绑定 +
   按客户端 IP 签名的封印。任何能改写本文件的克隆者仍可绕过，别把它当绝对防线。
   v6 加固：官方域名写死成表（不跟可改的 REAL 走）、非官方域只跳转不回退 wipe、
   执行证明 data-cowmc-seal-ran（seal 被改 type/src 没跑时由 app.js 兜底跳转）。 */
(function () {
  'use strict';

  var MIRROR = 'gavin-crazycoding.github.io';
  var VERIFY = 'https://www.cowmc.net/api/seal/verify';
  var host = location.hostname.toLowerCase().replace(/\.$/, '');
  var isLocal = host === 'localhost' || host === '127.0.0.1';
  // 官方域名单写死在这里，不跟可被克隆者改写的 REAL 常量走：
  // 只改 REAL 不会再把自己伪装成官方域、骗进可被 hook 的 wipe 分支。
  var OFFICIAL_HOSTS = {
    'www.cowmc.net': 1,
    'cowmc.net': 1,
    'pro.cowmc.net': 1,
    'gavin-crazycoding.github.io': 1
  };
  var isOfficialHost = Object.prototype.hasOwnProperty.call(OFFICIAL_HOSTS, host);
  // 锁屏状态只认闭包变量：window.__cowmcSealLocked 仅供外部观察，
  // 克隆页预置它不会再让 lock() 提前返回（v4 的 82 字节绕过）。
  var _locked = false;
  // 执行证明：app.js 会检查这个属性，seal 被改 type/src 没跑时由 app.js 兜底跳转
  try { document.documentElement.setAttribute('data-cowmc-seal-ran', '1'); } catch (e) {}

  var LOCK_HTML = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="robots" content="noindex,nofollow">' +
    '<title>这不是 cowmc 官方站点</title>' +
    '<style>html,body{margin:0;height:100%}body{background:#0d1117;color:#e6edf3;' +
    'display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;' +
    'font:16px/1.8 system-ui,-apple-system,"Segoe UI",sans-serif}' +
    'main{max-width:560px}h1{font-size:1.5rem;margin:0 0 12px}p{color:#9fb0c7;margin:0 0 8px}' +
    'a{display:inline-block;margin-top:18px;padding:10px 18px;border-radius:10px;' +
    'background:linear-gradient(135deg,#5b8cff,#8b5cf6);color:#fff;text-decoration:none}' +
    'small{display:block;margin-top:14px;color:#6b7c93}</style></head><body data-cowmc-lock="1">' +
    '<main><h1>这不是 cowmc 官方站点</h1>' +
    '<p>当前域名未通过官方域名校验，为防止钓鱼，本页已停用。请勿在此输入密钥或密码。</p>' +
    '<p>This is not the official cowmc site. This page has been disabled to prevent phishing. ' +
    'Never enter your key or password here.</p>' +
    '<a href="https://www.cowmc.net/">前往官方站点 www.cowmc.net</a>' +
    '<small>官方域名：www.cowmc.net · 注册与密钥：pro.cowmc.net</small></main></body></html>';

  // canary 通道：HTML 里的 1px 图、app.js 的动态图、style.css 的伪元素、这里的信标
  // 互为备份。keepalive 让信标在随后的 location.replace 跳转中仍能发出去。
  function canary(tag) {
    try {
      fetch('https://www.cowmc.net/__canary?p=' + tag + '&n=' + Math.random().toString(16).slice(2), {
        mode: 'no-cors',
        cache: 'no-store',
        keepalive: true,
        referrerPolicy: 'unsafe-url'
      }).catch(function () {});
    } catch (e) {}
  }
  try {
    var beacon = new Image();
    beacon.referrerPolicy = 'unsafe-url';
    beacon.src = 'https://www.cowmc.net/__canary?p=seal&n=' + Math.random().toString(16).slice(2);
  } catch (e0) {}

  // 防前置 hook：克隆页可以在 seal 之前把 document.write / createElement 改成空函数，
  // 让锁屏失效。先确认关键 API 仍是原生实现，再抓一份引用固定住，后续 hook 也改不掉。
  function isNative(fn) {
    try {
      return /\{\s*\[native code\]\s*\}/.test(Function.prototype.toString.call(fn));
    } catch (e) { return false; }
  }
  var _write = document.write;
  var _open = document.open;
  var _close = document.close;
  var _create = document.createElement;
  var _query = document.querySelector;
  var _listen = document.addEventListener;
  var hijacked = !isNative(_write) || !isNative(_open) || !isNative(_close) ||
                 !isNative(_create) || !isNative(_query) || !isNative(_listen);
  if (hijacked) {
    // 官方域上遇到扩展/环境改写 API 时不跳转，避免自己把自己踢进循环
    if (!isOfficialHost) {
      canary('hijack');
      try { location.replace('https://www.cowmc.net/?seal=hijack'); } catch (e1) {}
      // 跳转失败也不回退到可被 hook 的 wipe：直接清空页面并中断
      try { document.documentElement.innerHTML = ''; } catch (e2) {}
      throw new Error('cowmc-seal');
    }
  }
  _write = _write.bind(document);
  _open = _open.bind(document);
  _close = _close.bind(document);
  _create = _create.bind(document);
  _query = _query.bind(document);
  _listen = _listen.bind(document);

  function wipe(reason) {
    try { window.__cowmcSealLocked = reason; } catch (e) {}
    try {
      _open();
      _write(LOCK_HTML);
      _close();
    } catch (e) {
      try { document.documentElement.innerHTML = LOCK_HTML; } catch (e2) {}
    }
  }

  function block(e) {
    if (!_locked) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href^="https://www.cowmc.net"]') : null;
    if (a) return;
    if (e.preventDefault) e.preventDefault();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    return false;
  }

  function lock(reason) {
    if (_locked) return;
    _locked = true;
    // 只用于外部观察；克隆页可以把它设成不可写属性，赋值失败也不能影响锁屏
    try { window.__cowmcSealLocked = reason; } catch (e) {}
    // 非官方域：直接送回官方站，不再依赖 document.write / createElement。
    // 克隆页 hook 掉这些 API 或欺骗 isNative 都没用，location 改不动。
    if (!isOfficialHost && !isLocal) {
      canary('lock');
      try {
        location.replace('https://www.cowmc.net/?seal=' + encodeURIComponent(reason));
      } catch (e) {}
      // 跳转失败也不回退到可被 hook 的 wipe：清空页面并中断
      try { document.documentElement.innerHTML = ''; } catch (e2) {}
      throw new Error('cowmc-seal');
    }
    // 官方域（或本地预览）：用锁屏页兜底，避免网络抖动把正常访客踢走
    // 解析阶段先隐藏整页，避免克隆页在锁屏铺开前被看到或操作
    try {
      var s = _create('style');
      s.setAttribute('data-cowmc-hide', '1');
      s.textContent = 'html{visibility:hidden!important}';
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {}
    ['submit', 'click', 'keydown', 'mousedown', 'touchstart', 'pointerdown'].forEach(function (t) {
      window.addEventListener(t, block, true);
    });
    // DOM 解析完再整体替换；解析阶段 document.open 会重入解析器
    if (document.readyState === 'loading') {
      _listen('DOMContentLoaded', function () { wipe(reason); }, { once: true });
    } else {
      wipe(reason);
    }
    // 通用"删遮罩"脚本会失效：页面本身已被替换，拆掉就再铺一遍
    setInterval(function () {
      if (document.readyState === 'loading') return;
      if (_locked &&
          (!document.body || !document.body.hasAttribute('data-cowmc-lock'))) {
        wipe(reason);
      }
    }, 800);
  }

  // 本地预览：仅 localhost/127.0.0.1 且带 ?cowmc-dev=1 时放行，生产域名不在白名单
  if (isLocal) {
    if (/(^|[?&])cowmc-dev=1(&|$)/.test(location.search)) return;
    lock('host');
    return;
  }
  if (!isOfficialHost) {
    lock('host');
    return;
  }
  // 自有 GitHub 镜像没有服务端封印，直接放行
  if (host === MIRROR) return;

  // nonce 已被消费（浏览器回退、连点刷新复用旧页面）：静默取一张新页面换新封印，
  // 不锁屏误伤正常访客；只有重试仍 replay 才锁。
  function refetchSeal() {
    var t = setTimeout(function () { lock('replay'); }, 6000);
    fetch(location.href, { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.text(); })
      .then(function (html) {
        clearTimeout(t);
        var m = /<meta\s+name="cowmc-seal"\s+content="([^"]*)"/i.exec(html);
        if (!m) { lock('replay'); return; }
        verify(m[1], true);
      })
      .catch(function () {
        clearTimeout(t);
        lock('replay');
      });
  }

  function verify(content, retried) {
    var p = content.split('|');
    var declared = (p[0] || '').toLowerCase();
    // 封印必须声明当前域名：改 REAL 常量但没改 meta 的克隆会在这里被抓住
    if (declared !== host) { lock('meta-host'); return; }
    var q = '?host=' + encodeURIComponent(host);
    if (p.length === 4) {
      q += '&ts=' + encodeURIComponent(p[1]) +
           '&nonce=' + encodeURIComponent(p[2]) +
           '&sig=' + encodeURIComponent(p[3]);
    } else if (p.length !== 1) {
      lock('bad-seal');
      return;
    }
    var timer = setTimeout(function () { lock('timeout'); }, 6000);
    fetch(VERIFY + q, {
      cache: 'no-store',
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    }).then(function (r) {
      return r.ok ? r.json() : { ok: false };
    }).then(function (d) {
      clearTimeout(timer);
      if (d && d.err === 'replay') {
        if (retried) { lock('replay'); return; }
        refetchSeal();
        return;
      }
      if (!d || d.ok !== true) { lock('verify'); return; }
      // 校验通过：给 app.js 留一个"封印确实跑过且通过"的标记
      try { document.documentElement.setAttribute('data-cowmc-seal-ok', content); } catch (e) {}
    }).catch(function () {
      clearTimeout(timer);
      lock('network');
    });
  }

  var meta = _query('meta[name="cowmc-seal"]');
  if (meta) {
    verify((meta.getAttribute('content') || '').trim(), false);
  } else {
    // 渲染服务可能把 meta 注入在脚本之后，等 DOM 解析完再取
    _listen('DOMContentLoaded', function () {
      var m = _query('meta[name="cowmc-seal"]');
      if (m) verify((m.getAttribute('content') || '').trim(), false);
      else lock('no-seal');
    }, { once: true });
  }
})();
