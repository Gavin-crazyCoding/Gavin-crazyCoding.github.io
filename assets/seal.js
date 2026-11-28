/* cowmc 域名封印自检：克隆站换域名、照搬旧页面或篡改封印都会自锁。
   客户端检查只负责"降噪"；真正的防线在服务端：Host 白名单 + Origin 绑定 +
   按客户端 IP 签名的封印。任何能改写本文件的克隆者仍可绕过，别把它当绝对防线。 */
(function () {
  'use strict';

  var REAL = 'www.cowmc.net';
  var BARE = 'cowmc.net';
  var MIRROR = 'gavin-crazycoding.github.io';
  var PRO = 'pro.cowmc.net';
  var VERIFY = 'https://www.cowmc.net/api/seal/verify';
  var host = location.hostname.toLowerCase().replace(/\.$/, '');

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

  function wipe(reason) {
    window.__cowmcSealLocked = reason;
    try {
      document.open();
      document.write(LOCK_HTML);
      document.close();
    } catch (e) {
      try { document.documentElement.innerHTML = LOCK_HTML; } catch (e2) {}
    }
  }

  function block(e) {
    if (!window.__cowmcSealLocked) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href^="https://www.cowmc.net"]') : null;
    if (a) return;
    if (e.preventDefault) e.preventDefault();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    return false;
  }

  function lock(reason) {
    if (window.__cowmcSealLocked) return;
    window.__cowmcSealLocked = reason;
    // 解析阶段先隐藏整页，避免克隆页在锁屏铺开前被看到或操作
    try {
      var s = document.createElement('style');
      s.setAttribute('data-cowmc-hide', '1');
      s.textContent = 'html{visibility:hidden!important}';
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {}
    ['submit', 'click', 'keydown', 'mousedown', 'touchstart', 'pointerdown'].forEach(function (t) {
      window.addEventListener(t, block, true);
    });
    // DOM 解析完再整体替换；解析阶段 document.open 会重入解析器
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { wipe(reason); }, { once: true });
    } else {
      wipe(reason);
    }
    // 通用"删遮罩"脚本会失效：页面本身已被替换，拆掉就再铺一遍
    setInterval(function () {
      if (document.readyState === 'loading') return;
      if (window.__cowmcSealLocked &&
          (!document.body || !document.body.hasAttribute('data-cowmc-lock'))) {
        wipe(reason);
      }
    }, 800);
  }

  // 本地预览：仅 localhost/127.0.0.1 且带 ?cowmc-dev=1 时放行，生产域名不在白名单
  var isLocal = host === 'localhost' || host === '127.0.0.1';
  if (isLocal) {
    if (/(^|[?&])cowmc-dev=1(&|$)/.test(location.search)) return;
    lock('host');
    return;
  }
  if (host !== REAL && host !== BARE && host !== MIRROR && host !== PRO) {
    lock('host');
    return;
  }
  // 自有 GitHub 镜像没有服务端封印，直接放行
  if (host === MIRROR) return;

  function start(meta) {
    var content = (meta.getAttribute('content') || '').trim();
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
      if (!d || d.ok !== true) lock('verify');
    }).catch(function () {
      clearTimeout(timer);
      lock('network');
    });
  }

  var meta = document.querySelector('meta[name="cowmc-seal"]');
  if (meta) {
    start(meta);
  } else {
    // 渲染服务可能把 meta 注入在脚本之后，等 DOM 解析完再取
    document.addEventListener('DOMContentLoaded', function () {
      var m = document.querySelector('meta[name="cowmc-seal"]');
      if (m) start(m); else lock('no-seal');
    }, { once: true });
  }
})();
