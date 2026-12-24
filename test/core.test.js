import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { confidenceBar, fitMessage, formatAnalysis, formatError, imageFrom, parseAnalysis } from '../core.js';

// Generated once from the Python bot's utils/formatter.py before the port, so the Worker's messages are byte-identical.
const golden = JSON.parse(readFileSync(new URL('./fixtures/format-golden.json', import.meta.url), 'utf8'));

test('formatter output matches the Python bot exactly', () => {
  for (const [name, { input, html }] of Object.entries(golden)) {
    const actual = name === '_error' ? formatError(input) : formatAnalysis(input);
    assert.equal(actual, html, name);
  }
});

test('confidence bar', () => {
  assert.equal(confidenceBar(0), '░'.repeat(12));
  assert.equal(confidenceBar(100), '█'.repeat(12));
  assert.equal(confidenceBar(150), '█'.repeat(12));
  assert.equal(confidenceBar(50, 8), '████░░░░');
});

test('parseAnalysis: plain JSON, fenced JSON, garbage', () => {
  assert.equal(parseAnalysis('{"best_guess":{"location":"A"}}').best_guess.location, 'A');
  assert.equal(parseAnalysis('```json\n{"best_guess":{"location":"B"}}\n```').best_guess.location, 'B');
  const bad = parseAnalysis('not json at all');
  assert.equal(bad.best_guess.location, 'Unable to determine');
  assert.equal(bad.reasoning, 'not json at all');
  assert.equal(parseAnalysis('[1,2]').best_guess.confidence, 0);
  assert.equal(parseAnalysis(undefined).best_guess.confidence_label, 'Failed');
});

test('fitMessage keeps whole lines under the Telegram cap', () => {
  const short = '<b>hi</b>';
  assert.equal(fitMessage(short), short);
  const long = Array.from({ length: 400 }, (_, i) => `<i>line ${i} &amp; more</i>`).join('\n');
  const fitted = fitMessage(long);
  assert.ok(fitted.length <= 4096);
  assert.ok(fitted.endsWith('<i>… (trimmed to fit Telegram)</i>'));
  for (const line of fitted.split('\n').filter(Boolean)) assert.match(line, /^<i>.*<\/i>$/);
});

test('imageFrom', () => {
  assert.deepEqual(imageFrom({ photo: [{ file_id: 'a' }, { file_id: 'b' }] }), { fileId: 'b', mime: 'image/jpeg' });
  assert.deepEqual(imageFrom({ document: { file_id: 'd', mime_type: 'image/PNG' } }), { fileId: 'd', mime: 'image/png' });
  assert.deepEqual(imageFrom({ document: { file_id: 'd', mime_type: 'image/jpg' } }), { fileId: 'd', mime: 'image/jpeg' });
  assert.deepEqual(imageFrom({ document: { file_id: 'd', mime_type: 'image/tiff' } }), { notImage: true });
  assert.deepEqual(imageFrom({ document: { file_id: 'd', mime_type: 'image/png', file_size: 6e6 } }), { tooBig: true });
  assert.equal(imageFrom({ document: { file_id: 'd', mime_type: 'application/pdf' } }), null);
  assert.equal(imageFrom({ text: 'hi' }), null);
});
