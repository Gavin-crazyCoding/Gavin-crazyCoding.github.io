/* cowmc 域名封印自检：克隆站换域名、照搬旧页面或篡改封印都会自锁。
   本文件随静态站点发布，克隆站也会复制它，因此不依赖服务端注入的脚本。 */
(function () {
  'use strict';

  var REAL = 'www.cowmc.net';
  var BARE = 'cowmc.net';
  var MIRROR = 'gavin-crazycoding.github.io';
  var LOCAL = { 'localhost': 1, '127.0.0.1': 1 };
  var host = location.hostname.toLowerCase();

  function lock(reason) {
    // 立刻截断表单提交，不等页面渲染完
    document.addEventListener('submit', function (e) { e.preventDefault(); }, true);
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (a && /^(https?:)?\/\//.test(a.getAttribute('href') || '')) e.preventDefault();
    }, true);
    document.addEventListener('DOMContentLoaded', function () {
      var box = document.createElement('div');
      box.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:#0d1117;color:#e6edf3;' +
        'display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;' +
        'font:16px/1.8 system-ui,-apple-system,"Segoe UI",sans-serif');
      var inner = document.createElement('div');
      var h = document.createElement('h1');
      h.textContent = '这不是 cowmc 官方站点';
      var p = document.createElement('p');
      p.textContent = '当前域名未通过官方域名校验，为防止钓鱼，本页已停用。请勿在此输入密钥或密码。';
      var a = document.createElement('a');
      a.href = 'https://www.cowmc.net/';
      a.textContent = '前往官方站点 www.cowmc.net';
      a.setAttribute('style', 'display:inline-block;margin-top:16px;padding:10px 18px;border-radius:10px;' +
        'background:linear-gradient(135deg,#5b8cff,#8b5cf6);color:#fff;text-decoration:none');
      inner.appendChild(h); inner.appendChild(p); inner.appendChild(a);
      box.appendChild(inner);
      document.body.appendChild(box);
      window.__cowmcSealLocked = reason || 'unknown';
    });
  }

  if (host !== REAL && host !== BARE && host !== MIRROR && !LOCAL[host]) {
    lock('host');
    return;
  }
  // 自有 GitHub 镜像与本地预览没有服务端封印，放行
  if (host === MIRROR || LOCAL[host]) return;

  document.addEventListener('DOMContentLoaded', function () {
    var meta = document.querySelector('meta[name="cowmc-seal"]');
    // 渲染服务故障时 nginx 会回退静态页，没有封印也放行；非主站域名前面已自锁
    if (!meta) return;
    var p = (meta.getAttribute('content') || '').split('|');
    if (p.length !== 4 || !/^\d+$/.test(p[1])) { lock('bad-seal'); return; }
    var q = '?host=' + encodeURIComponent(p[0]) +
            '&ts=' + encodeURIComponent(p[1]) +
            '&nonce=' + encodeURIComponent(p[2]) +
            '&sig=' + encodeURIComponent(p[3]);
    var timer = setTimeout(function () { lock('timeout'); }, 5000);
    fetch('/api/seal/verify' + q, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : { ok: false }; })
      .then(function (d) { clearTimeout(timer); if (!d.ok) lock('verify'); })
      .catch(function () { clearTimeout(timer); lock('network'); });
  });
})();
