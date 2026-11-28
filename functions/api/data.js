import { buildData, json, errorResponse } from '../../lib/notion.js';

export async function onRequestGet({ env }) {
  if (!env.NOTION_TOKEN) return json({ setupNeeded: true });
  try {
    return json(await buildData(env));
  } catch (e) {
    return errorResponse(e);
  }
}
