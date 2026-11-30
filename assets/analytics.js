// Google Analytics 4, loaded only after the visitor accepts.
// Put your Measurement ID (G-XXXXXXXXXX) below. While it is the placeholder, nothing loads and no banner shows.
(() => {
  const GA_ID = 'G-N78LFEXHJQ';
  if (!/^G-[A-Z0-9]{6,}$/.test(GA_ID) || GA_ID === 'G-XXXXXXXXXX') return;

  const KEY = 'ga-consent';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };

  function load() {
    const s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', GA_ID, { anonymize_ip: true });
  }

  function banner() {
    const b = document.createElement('div');
    b.className = 'consent mono'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Analytics consent');
    b.innerHTML = '<span>This site uses Google Analytics cookies to count visits.</span>' +
      '<span class="consent-actions"><button type="button" class="btn mono" data-v="no">decline</button>' +
      '<button type="button" class="btn mono consent-ok" data-v="yes">accept</button></span>';
    b.addEventListener('click', e => {
      const v = e.target.getAttribute && e.target.getAttribute('data-v'); if (!v) return;
      set(v); b.remove(); if (v === 'yes') load();
    });
    document.body.appendChild(b);
  }

  const c = get();
  if (c === 'yes') load();
  else if (c !== 'no') (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', banner) : banner());
})();
