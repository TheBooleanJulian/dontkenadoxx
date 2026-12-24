// DontKenaDoxx on Cloudflare Workers: OSINT geolocation from a photo.
//
//   POST /webhook   Telegram updates, checked against WEBHOOK_SECRET
//   GET  /healthz   bot-core health JSON (the bot-core fan-out gates on it); / and /status branded page
//
// Send or forward a photo (or an image file): the model analyses it through thebooleanjulian-llm (use case geo-locate)
// and the bot edits its status message into the full analysis, ending with a privacy tip.
// Nothing is stored: no database. The 30-second per-user cooldown is in memory, as it was in the Python bot.

import { log, api, verifyWebhook, parseCommand, healthz, statusPage, serveBrand } from 'thebooleanjulian-bot-core';
import {
  COOLDOWN_SECONDS, HELP_TEXT, OSINT_SYSTEM_PROMPT, START_TEXT, THINKING_MESSAGES, USER_INSTRUCTION,
  fitMessage, formatAnalysis, formatError, imageFrom, parseAnalysis
} from './core.js';

const SERVICE = 'dontkenadoxx';
const HTML = { parse_mode: 'HTML' };

// ── model (thebooleanjulian-llm, over its service binding) ─────────────────
async function analyseImage(env, dataUrl) {
  if (!env.LLM) throw new Error('LLM binding missing');
  const res = await env.LLM.fetch('https://llm/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-TBJ-Service': SERVICE, 'X-TBJ-Use-Case': 'geo-locate' },
    body: JSON.stringify({
      max_tokens: 2000,
      messages: [
        { role: 'system', content: OSINT_SYSTEM_PROMPT },
        { role: 'user', content: [{ type: 'image_url', image_url: { url: dataUrl } }, { type: 'text', text: USER_INSTRUCTION }] }
      ]
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`analysis service error ${res.status} ${data?.error?.code || ''} (trace ${res.headers.get('x-tbj-trace-id') || '-'})`.trim());
  return parseAnalysis(data.choices?.[0]?.message?.content);
}

// ── per-user cooldown (best effort: per isolate, like the Python dict) ─────
const lastRun = new Map();
export const _resetCooldowns = () => lastRun.clear(); // tests

function cooldownLeft(userId, nowMs) {
  const prev = lastRun.get(userId);
  if (prev != null && nowMs - prev < COOLDOWN_SECONDS * 1000) return Math.trunc(COOLDOWN_SECONDS - (nowMs - prev) / 1000);
  lastRun.set(userId, nowMs);
  return 0;
}

// ── telegram ───────────────────────────────────────────────────────────────
const send = (env, chatId, text, extra = {}) => api(env, 'sendMessage', { chat_id: chatId, text, ...extra });
const edit = (env, chatId, messageId, text) =>
  api(env, 'editMessageText', { chat_id: chatId, message_id: messageId, text, ...HTML });

async function download(env, fileId) {
  const file = await api(env, 'getFile', { file_id: fileId });
  const res = await fetch(`https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.file_path}`);
  if (!res.ok) throw new Error(`file download ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function onImage(env, message, image, nowMs) {
  const chatId = message.chat.id;
  const userId = message.from?.id;
  if (image.notImage) {
    return send(env, chatId, "❌ That doesn't look like an image file leh.\nSend a JPEG, PNG, or WebP photo.");
  }
  if (image.tooBig) {
    return send(env, chatId, '❌ That file is too big for me leh. Send it as a photo, or an image file under 5 MB.');
  }
  const left = cooldownLeft(userId, nowMs);
  if (left > 0) {
    return send(env, chatId, `⏳ <b>Eh, steady lah!</b>\nWait <b>${left}s</b> more before sending another photo.`, HTML);
  }

  const status = await send(env, chatId, THINKING_MESSAGES[0], HTML);
  try {
    const bytes = await download(env, image.fileId);
    if (bytes.length < 1024) {
      return edit(env, chatId, status.message_id, '⚠️ <b>Image too small to analyze.</b>\nSend a proper photo, not a thumbnail.');
    }
    await edit(env, chatId, status.message_id, THINKING_MESSAGES[1]);
    const result = await analyseImage(env, `data:${image.mime};base64,${Buffer.from(bytes).toString('base64')}`);
    await edit(env, chatId, status.message_id, fitMessage(formatAnalysis(result)));
    log.info('analysis complete', { confidence: Number(result.best_guess?.confidence) || 0 }); // never the location
  } catch (err) {
    log.error('analysis failed', { error: err.message });
    await edit(env, chatId, status.message_id, formatError(err.message)).catch(() => {});
  }
}

async function onMessage(env, message, nowMs) {
  const cmd = parseCommand(message.text, env.BOT_USERNAME);
  if (cmd?.name === 'start') return send(env, message.chat.id, START_TEXT, HTML);
  if (cmd?.name === 'help') return send(env, message.chat.id, HELP_TEXT, HTML);
  const image = imageFrom(message);
  if (image) return onImage(env, message, image, nowMs);
  return undefined; // anything else: no reply, as before
}

export async function handleUpdate(env, update, nowMs = Date.now()) {
  try {
    if (update.message) await onMessage(env, update.message, nowMs);
  } catch (err) {
    // Never let one bad update fail the webhook: Telegram would retry it forever.
    log.error('update failed', { update_id: update.update_id, error: err.message });
  }
}

// ── http ───────────────────────────────────────────────────────────────────
export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);

    const brand = serveBrand(request);
    if (brand) return brand;
    if (pathname === '/healthz') return healthz(env, { checks: { gateway: env.LLM ? 'ok' : 'FAIL: LLM binding missing' } });
    if (pathname === '/' || pathname === '/status') {
      return statusPage(env, {
        name: 'DontKenaDoxx',
        username: env.BOT_USERNAME ? `@${env.BOT_USERNAME}` : '',
        icon: '🗺️',
        description: 'Send a photo: an OSINT-style read of where it was taken, across 10 categories of clues, and a tip on what gave it away.',
        ok: Boolean(env.LLM),
        commands: [['/start', 'What the bot does'], ['/help', 'Tips for best results']]
      });
    }
    if (pathname === '/webhook' && request.method === 'POST') {
      if (!verifyWebhook(request, env)) return new Response('forbidden', { status: 403 });
      const update = await request.json().catch(() => null);
      if (update) ctx.waitUntil(handleUpdate(env, update));
      return new Response('ok');
    }
    return new Response('not found', { status: 404 });
  }
};
