/**
 * ★ وضع الصيانة (Maintenance Mode) — إيقاف مؤقت للموقع بالكامل
 *
 * ملف مستقل لا يمس أي ملف آخر في المشروع — إزالته تعيد الموقع لحالته السابقة حرفياً.
 *
 * ماذا يفعل:
 * 1) يعيد صفحة HTML سوداء (نص أبيض، بالإنجليزية، بحالة 503) لكل طلب — الصفحات، API،
 *    الأصول، public — بدون أي matcher: وثائق Next الرسمية (Next 16) تنص أن Proxy بدون
 *    matcher يُستدعى لكل طلب بما فيه _next/static وpublic — أي لا مسار يمكن الوصول إليه.
 * 2) يستبدل /sw.js (service worker الـPWA المسجّل من app-context وenable-push) بسكربت
 *    إزالة ذاتية: يمسح كل ذاكرات التخزين المؤقت للمتصفح، يلغي تسجيل الـSW القديم،
 *    ويعيد تحميل الألسنة المفتوحة — كي لا يبقى أي زائر عائد يتصفح النسخة المخبأة
 *    متجاوزاً وضع الصيانة (المتصفح يجدد فحص الـSW عند كل تنقّل، وsw.js الأصلي يُخدَم
 *    أصلاً بـno-store فالفحص يتم فوراً).
 * 3) رأس Clear-Site-Data يجبر المتصفحات الداعمة (Chrome/Firefox/Edge) على تفريغ الكاش
 *    والتخزين فوراً عند استلام الصفحة.
 *
 * إعادة تشغيل الموقع بعد الصيانة: حذف هذا الملف فقط + إعادة النشر — يعود كل شيء كما كان.
 */

import { NextResponse } from "next/server";

const MAINTENANCE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Site Temporarily Unavailable</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{height:100%}
body{background:#000;color:#fff;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px}
.card{max-width:580px}
.status{display:inline-flex;align-items:center;gap:10px;font-size:12.5px;letter-spacing:.22em;text-transform:uppercase;color:#9ca3af;margin-bottom:26px}
.dot{width:9px;height:9px;border-radius:50%;background:#fff;animation:pulse 1.7s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.2}}
h1{font-size:clamp(1.55rem,5vw,2.35rem);font-weight:700;letter-spacing:-.01em;line-height:1.25;margin-bottom:16px}
p{font-size:clamp(1rem,3vw,1.08rem);line-height:1.75;color:#d1d5db}
hr{border:none;border-top:1px solid #27272a;margin:30px auto;width:64px}
.foot{font-size:12px;color:#6b7280;letter-spacing:.14em;text-transform:uppercase}
</style>
</head>
<body>
<main class="card">
  <div class="status"><span class="dot"></span>Status: Offline</div>
  <h1>This website is currently unavailable</h1>
  <p>The site is temporarily down for scheduled maintenance.<br />All services will be restored shortly. Please check back later.<br />Thank you for your patience.</p>
  <hr />
  <div class="foot">Centre Aitigrine</div>
</main>
</body>
</html>`;

const KILL_SWITCH_SW = `self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      await self.registration.unregister();
      var clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      clients.forEach(function (client) { client.navigate(client.url); });
    } catch (e) { /* لا شيء */ }
  })());
});`;

export function proxy(request: Request): NextResponse {
  const pathname = new URL(request.url).pathname;

  /* المتصفح يجدد فحص سكربت الـSW عند كل تنقّل — فيستلم سكربت الإزالة بدل sw.js الأصلي */
  if (pathname === "/sw.js") {
    return new NextResponse(KILL_SWITCH_SW, {
      status: 200,
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store, max-age=0",
      },
    });
  }

  return new NextResponse(MAINTENANCE_HTML, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Retry-After": "86400",
      "Clear-Site-Data": '"cache", "storage"',
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
