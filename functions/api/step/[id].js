// 作業手順1つのチェックを Notion に反映する
import { setStep, json, errorResponse } from '../../../lib/notion.js';

export async function onRequestPost({ request, env, params }) {
  const id = String(params.id || '');
  if (!/^[0-9a-f-]{32,36}$/.test(id)) return json({ error: 'bad request' }, 400);
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  let body = {};
  try { body = await request.json(); } catch (e) {}
  try {
    return json(await setStep(env, id, body.checked));
  } catch (e) {
    return errorResponse(e);
  }
}
