/* Google Analytics, shared by every page on this site.

   Add it to a new page with one line in the <head>:
     <script src="/assets/analytics.js" defer></script>

   The measurement ID is here and in one other place, /yard/index.html.
   That page keeps its own copy because it has to forward people to the
   survey in well under a second, so it can't wait on this script.

   Local previews are not counted, so testing on localhost doesn't show
   up in the reports. */
(function () {
  'use strict';
  var ID = 'G-S8V9DFJPGF';

  var host = location.hostname;
  var local = !host || host === 'localhost' || host === '127.0.0.1' ||
              host === '[::1]' || host === '::1' || /\.local$/.test(host);
  if (local || location.protocol === 'file:') return;

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
  document.head.appendChild(s);

  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;          // so a page can send its own events
  gtag('js', new Date());
  gtag('config', ID);
})();
