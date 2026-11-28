// すべてのアクセス(画面もデータも)の入口で、本人確認をする。
import { verifyAccess } from '../lib/access.js';

export async function onRequest(context) {
  const email = await verifyAccess(context.request, context.env);
  if (!email) {
    return new Response(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<body style="font-family:sans-serif;padding:24px;line-height:1.7">' +
      '<h1 style="font-size:18px">ログインが必要です</h1>' +
      '<p>このページは本人だけが見られるように鍵がかかっています。Cloudflare Access の設定がまだか、ログインが切れています。</p></body>',
      { status: 403, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
    );
  }
  const res = await context.next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  out.headers.set('X-Frame-Options', 'DENY');
  out.headers.set('Referrer-Policy', 'no-referrer');
  return out;
}
