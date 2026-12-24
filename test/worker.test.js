// node --test   The webhook flow of worker.js. The gateway binding is a fake; global fetch is stubbed for Telegram.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker, { _resetCooldowns, handleUpdate } from '../worker.js';

const ANALYSIS = {
  best_guess: { location: 'Tiong Bahru, Singapore', confidence: 87, confidence_label: 'High' },
  clues: { text_signage: 'Seng Poh Rd' }, reasoning: 'Left traffic.', privacy_tip: 'Crop the sign.'
};

beforeEach(() => _resetCooldowns());

function setup({ reply = JSON.stringify(ANALYSIS), gatewayStatus = 200, fileBytes = 2048 } = {}) {
  const calls = [];
  const llm = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes('api.telegram.org/file/')) return new Response(new Uint8Array(fileBytes));
    if (u.includes('api.telegram.org')) {
      const method = u.split('/').pop();
      calls.push({ method, body: JSON.parse(init.body || '{}') });
      if (method === 'getFile') return Response.json({ ok: true, result: { file_path: 'photos/x.jpg' } });
      return Response.json({ ok: true, result: { message_id: 77 } });
    }
    throw new Error(`unexpected fetch ${u}`);
  };
  const env = {
    BOT_TOKEN: '123:abc', WEBHOOK_SECRET: 's3', BOT_USERNAME: 'dkdbot',
    LLM: {
      fetch: async (_u, init) => {
        llm.push({ useCase: init.headers['X-TBJ-Use-Case'], service: init.headers['X-TBJ-Service'], body: JSON.parse(init.body) });
        if (gatewayStatus !== 200) return Response.json({ error: { code: 'all_providers_failed' } }, { status: gatewayStatus });
        return Response.json({ choices: [{ message: { content: reply } }] });
      }
    }
  };
  return { env, calls, llm };
}
const msg = (fields, from = 42) => ({ update_id: 1, message: { message_id: 10, from: { id: from }, chat: { id: 42, type: 'private' }, ...fields } });
const photo = (from) => msg({ photo: [{ file_id: 'small' }, { file_id: 'big' }] }, from);
const texts = (calls) => calls.filter((c) => c.method === 'sendMessage' || c.method === 'editMessageText').map((c) => c.body.text);

test('webhook secret is required', async () => {
  const { env, calls } = setup();
  const res = await worker.fetch(new Request('https://x/webhook', { method: 'POST', body: '{}', headers: { 'X-Telegram-Bot-Api-Secret-Token': 'no' } }), env, { waitUntil() {} });
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
});

test('/start and /help reply in HTML', async () => {
  const { env, calls } = setup();
  await handleUpdate(env, msg({ text: '/start' }));
  await handleUpdate(env, msg({ text: '/help@dkdbot' }));
  assert.match(calls[0].body.text, /Wah, you found me!/);
  assert.match(calls[1].body.text, /Tips for Best Results/);
  assert.ok(calls.every((c) => c.body.parse_mode === 'HTML'));
});

test('photo: status, progress, then the analysis in the same message', async () => {
  const { env, calls, llm } = setup();
  await handleUpdate(env, photo());
  assert.equal(llm.length, 1);
  assert.equal(llm[0].service, 'dontkenadoxx');
  assert.equal(llm[0].useCase, 'geo-locate');
  assert.match(llm[0].body.messages[0].content, /You are DontKenaDoxx/);
  assert.match(llm[0].body.messages[1].content[0].image_url.url, /^data:image\/jpeg;base64,/);
  assert.equal(calls.find((c) => c.method === 'getFile').body.file_id, 'big');
  const t = texts(calls);
  assert.match(t[0], /is on the case/);
  assert.match(t[1], /Cross-referencing/);
  assert.match(t.at(-1), /<code>Tiong Bahru, Singapore<\/code>/);
  assert.match(t.at(-1), /PRIVACY TIP/);
  assert.equal(calls.at(-1).body.message_id, 77);
});

test('30-second cooldown per user', async () => {
  const { env, calls, llm } = setup();
  await handleUpdate(env, photo(), 1_000_000);
  await handleUpdate(env, photo(), 1_010_000);
  assert.match(texts(calls).at(-1), /Wait <b>20s<\/b> more/);
  await handleUpdate(env, photo(7), 1_010_000); // another user is not blocked
  await handleUpdate(env, photo(), 1_031_000);
  assert.equal(llm.length, 3);
});

test('tiny images, unsupported files, gateway failures, other messages', async () => {
  let s = setup({ fileBytes: 100 });
  await handleUpdate(s.env, photo());
  assert.match(texts(s.calls).at(-1), /Image too small/);
  assert.equal(s.llm.length, 0);

  s = setup();
  await handleUpdate(s.env, msg({ document: { file_id: 'd', mime_type: 'image/tiff' } }));
  assert.match(texts(s.calls).at(-1), /doesn't look like an image file leh/);
  await handleUpdate(s.env, msg({ document: { file_id: 'd', mime_type: 'application/pdf' } }));
  await handleUpdate(s.env, msg({ text: 'hello' }));
  assert.equal(texts(s.calls).length, 1);

  _resetCooldowns();
  s = setup({ gatewayStatus: 502 });
  await handleUpdate(s.env, photo());
  assert.match(texts(s.calls).at(-1), /Analysis Failed[\s\S]*analysis service error 502/);

  _resetCooldowns();
  s = setup({ reply: 'sorry, no JSON' });
  await handleUpdate(s.env, photo());
  assert.match(texts(s.calls).at(-1), /Unable to determine/);
});

test('healthz reports the gateway binding', async () => {
  const { env } = setup();
  const body = await (await worker.fetch(new Request('https://x/healthz'), env, {})).json();
  assert.equal(body.checks.gateway, 'ok');
});
