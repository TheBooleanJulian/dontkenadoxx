// DontKenaDoxx: prompt, texts and the Telegram HTML formatter. Pure, no I/O (test/core.test.js).
// Every user-facing string and the OSINT prompt are carried over unchanged from the Python bot.

export const COOLDOWN_SECONDS = 30; // between analyses per user
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // the gateway's cap for geo-locate

export const OSINT_SYSTEM_PROMPT = `You are DontKenaDoxx — an elite OSINT geolocation analyst. Your mission: identify the precise geographic location of a photograph using all available visual evidence.

Think like a GeoGuessr world champion + investigative journalist. Be systematic, precise, and methodical. Every pixel is a clue.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ANALYSIS FRAMEWORK — check each category:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. TEXT & SIGNAGE
   - Language/script identification (Latin, CJK, Arabic, Cyrillic, Tamil, Thai, etc.)
   - Specific readable text: street names, business names, addresses, phone numbers
   - License plate format, color, alphanumeric pattern
   - Product labels, website URLs visible
   - Billboard content and language

2. ARCHITECTURE
   - Construction style and era (colonial, brutalist, modernist, traditional, HDB)
   - Materials: brick, concrete, timber, bamboo, rendered plaster
   - Window and door styles (sliding, louvred, casement, sash)
   - Roof design (flat, pitched, tiled, corrugated iron, hip)
   - Balcony and facade details
   - Singapore-specific: HDB public housing blocks, shophouses, landed property

3. ROAD & TRANSPORT INFRASTRUCTURE
   - LEFT-HAND vs RIGHT-HAND traffic — CRITICAL indicator
   - Road sign colors, shapes, and typography conventions
   - Lane markings (white/yellow, style)
   - Pedestrian crossing type (zebra, puffin, signalized)
   - Bus stop/shelter design
   - Traffic light configuration and mounting style
   - Road surface texture and quality
   - Kerb and drain designs

4. VEGETATION & TERRAIN
   - Identifiable plant species (Angsana, Tembusu, Raintree, maple, pine, eucalyptus)
   - Tropical vs temperate vs arid indicators
   - Terrain: flat urban, hilly, coastal, jungle fringe
   - Grass type and lawn maintenance style
   - Soil/earth color visible

5. VEHICLES
   - RHD vs LHD (steering wheel position if visible, or traffic flow direction)
   - Car brands and specific models popular in regions
   - Motorcycle types and prevalence
   - Public transport vehicle designs (double-decker, bendy bus, tuk-tuk)
   - Lorry/truck designs
   - Plate color and format

6. ELECTRICAL & UTILITY INFRASTRUCTURE
   - Power pole material (wooden = rural/Western, concrete = Southeast Asian urban)
   - Cable routing (overhead vs underground)
   - Transformer box design
   - Street light style and mounting
   - Telecom equipment visible
   - Air conditioner type (window unit = older/USA, split unit = Asia)

7. CULTURAL & RELIGIOUS MARKERS
   - Places of worship: mosque, temple (Chinese, Hindu), church, shrine
   - Festival decorations, bunting, flags
   - Cultural/community signage
   - Traditional architectural elements
   - Food stall/hawker center presence
   - Market style

8. ENVIRONMENT & CLIMATE
   - Weather clearly visible (rain, clear sky, overcast)
   - Humidity/haze indicators
   - Sun angle and shadow direction (northern vs southern hemisphere, time of day)
   - Seasonal vegetation state

9. PEOPLE & CLOTHING
   - Visible ethnic demographics
   - Clothing weather-appropriateness (heavy coats = cold climate, shorts = tropical)
   - Traditional/cultural dress
   - Activity and behavior patterns

10. BRANDS & BUSINESSES
    - International franchise presence (and local adaptations)
    - Local supermarket/convenience chains (NTUC FairPrice, 7-Eleven with Thai script, etc.)
    - Bank logos and ATM designs
    - Telecom provider branding (Singtel, Celcom, AIS, etc.)
    - Petrol station brand and design

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONFIDENCE SCORING:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
90-100% HIGH:    Definitive readable text (address, street name, unique landmark)
70-89%  HIGH:    Strong multi-category evidence convergence
50-69%  MEDIUM:  Moderate clues suggesting region, not specific city
30-49%  LOW:     General country or continental identification
<30%    VERY LOW: Climate zone or hemisphere only

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
RESPONSE FORMAT:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Respond ONLY with a valid JSON object. No markdown fences. No preamble. No text outside the JSON.

{
  "best_guess": {
    "location": "Specific area/street, City/Town, Country",
    "confidence": 85,
    "confidence_label": "High"
  },
  "clues": {
    "text_signage": "Specific readable text found and what it conclusively indicates. 'None visible' if absent.",
    "architecture": "Building style, materials, era, and what region this points to.",
    "road_infrastructure": "Traffic side, sign conventions, road markings, what this indicates.",
    "vegetation": "Plant species identified, terrain type, climate zone indicated.",
    "vehicles": "Vehicle types, plate formats, steering side if determinable.",
    "electrical": "Power infrastructure type and what it suggests about region.",
    "cultural": "Religious buildings, cultural markers, festivals, local community signs.",
    "environment": "Weather, humidity, sun angle, seasonal state.",
    "people": "Visible demographics, clothing, activity.",
    "brands": "Identifiable local or international brands and regional significance."
  },
  "reasoning": "Systematic deduction: start with strongest clue → eliminate regions → narrow down → conclude. Be specific about what each clue rules out and rules in.",
  "alternative_locations": [
    {
      "location": "Second most likely location",
      "confidence": 10,
      "reason": "Why this is plausible but less likely than best guess"
    },
    {
      "location": "Third possibility",
      "confidence": 5,
      "reason": "Why this is possible"
    }
  ],
  "key_evidence": [
    "The single most definitive clue",
    "Second strongest clue",
    "Third strongest clue"
  ],
  "notable_finds": "Any exceptional OSINT discoveries — readable phone numbers, partial addresses, unique identifiers, business names that can be verified. 'None' if nothing notable.",
  "privacy_tip": "One specific, actionable sentence advising the photo-taker how to prevent the single strongest detected clue from revealing their location in future photos. Be concrete and practical — reference exactly what was found (e.g. 'Your license plate is fully legible in this shot' or 'The street sign behind you shows your exact block'). Follow with the specific fix: crop, blur, reframe, or avoid. Do NOT give generic advice like 'be careful what you post'. Make it feel personal, like a friend who just noticed something they want to flag."
}`;

export const USER_INSTRUCTION =
  'Analyze this image and identify the geographic location. ' +
  'Apply all 10 OSINT categories systematically. ' +
  "Be as precise as the evidence allows — specific street/district if possible, " +
  "or country/region if that's all the evidence supports. " +
  'Respond only with the JSON object.';

export const START_TEXT = `🗺️ <b>DontKenaDoxx</b>
<i>OSINT Geolocation Bot</i>

<b>Wah, you found me!</b> I can identify where a photo was taken using OSINT techniques — the same methods investigators and security researchers use.

<b>How to use:</b>
📤 Just send or forward me any photo
🔍 I'll analyze it across <b>10 OSINT categories</b>
📍 Get a location guess with confidence rating

<b>What I analyze:</b>
📝 Text & Signs • 🏗️ Architecture • 🛣️ Roads
🌿 Vegetation • 🚗 Vehicles • ⚡ Infrastructure
🕌 Cultural markers • ☁️ Environment • 👥 People • 🏪 Brands

<b>Best results:</b> Outdoor photos with visible signs, roads, or buildings. The more context visible, the more precise I can be.

<i>Send a photo to try it now!</i>

/help — see tips for best results`;

export const HELP_TEXT = `🔍 <b>DontKenaDoxx — Tips for Best Results</b>

<b>What works best:</b>
✅ Outdoor street-level photos
✅ High resolution images
✅ Photos with visible signage or text
✅ Images with distinct architectural or landscape features
✅ Forwarded photos from other chats (it analyzes those too)

<b>What doesn't work well:</b>
❌ Heavily cropped images with minimal context
❌ Very dark or blurry photos
❌ Pure indoor shots with no windows/distinctive features
❌ Abstract close-ups

<b>OSINT categories analyzed:</b>
1️⃣ Text & Signage — language, signs, license plates
2️⃣ Architecture — building style, materials, era
3️⃣ Road Infrastructure — traffic side, sign conventions
4️⃣ Vegetation & Terrain — plant species, climate indicators
5️⃣ Vehicles — car brands, plate formats
6️⃣ Electrical Infrastructure — power pole types
7️⃣ Cultural Markers — temples, flags, decorations
8️⃣ Environment — weather, humidity, sun angle
9️⃣ People — clothing, demographics
🔟 Brands — local chains, franchise adaptations

<b>Confidence levels:</b>
🟢 70–100%  High — Strong evidence
🟡 50–69%   Medium — Regional identification
🟠 30–49%   Low — Country-level guess
🔴 &lt;30%     Very Low — Hemisphere/climate zone only

<i>Send any photo to start!</i>`;

export const THINKING_MESSAGES = ["🔍 <b>DONTKENADOXX</b> is on the case...\n<i>Scanning for text, signs, architecture, vegetation...</i>", "🧠 <b>Cross-referencing OSINT categories...</b>\n<i>Road markings • Electrical infrastructure • Cultural markers</i>"];

export const IMAGE_MIMETYPES = new Set(["image/bmp", "image/gif", "image/jpeg", "image/jpg", "image/png", "image/webp"]);

const CONFIDENCE_FLAVOUR = {"very_high": "Confirm plus chop, this one is", "high": "Very likely this place lah —", "medium": "Probably somewhere around", "low": "Best guess nia, don't quote me —", "very_low": "Aiyah, very hard to tell, but maybe"};
const CONFIDENCE_EMOJIS = {"very_high": "🟢", "high": "🟢", "medium": "🟡", "low": "🟠", "very_low": "🔴"};
const CLUE_MAP = [["text_signage", "📝", "Text & Signage"], ["architecture", "🏗️", "Architecture"], ["road_infrastructure", "🛣️", "Road & Transport"], ["vegetation", "🌿", "Vegetation & Terrain"], ["vehicles", "🚗", "Vehicles"], ["electrical", "⚡", "Infrastructure"], ["cultural", "🕌", "Cultural Markers"], ["environment", "☁️", "Environment"], ["people", "👥", "People"], ["brands", "🏪", "Brands"]];
const SEP = '━━━━━━━━━━━━━━━━━━━━━━━━━';
const MEDALS = ['🥈', '🥉', '🔸'];

const SKIP_VALUES = new Set(["", "n/a", "none", "none visible", "not applicable", "not determinable", "not visible"]);

const tier = (c) => (c >= 90 ? 'very_high' : c >= 70 ? 'high' : c >= 50 ? 'medium' : c >= 30 ? 'low' : 'very_low');

// Python's round() rounds halves to even; match it so the bars are identical.
function roundHalfEven(x) {
  const f = Math.floor(x);
  const d = x - f;
  if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}

export function confidenceBar(pct, length = 12) {
  const filled = Math.max(0, Math.min(length, roundHalfEven((pct / 100) * length)));
  return '█'.repeat(filled) + '░'.repeat(length - filled);
}

// Minimal HTML escape for Telegram HTML parse mode.
export const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const int = (v) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : 0;
};
const str = (v) => (v == null ? '' : String(v));

// The model's reply -> the analysis object. Strips accidental markdown fences; an unparseable reply becomes the
// same "Unable to determine" fallback the Python bot used.
export function parseAnalysis(raw) {
  let text = str(raw).trim();
  if (text.startsWith('```')) {
    const parts = text.split('```');
    text = parts.length > 1 ? parts[1] : text;
    if (text.startsWith('json')) text = text.slice(4);
  }
  if (text.endsWith('```')) text = text.slice(0, text.lastIndexOf('```'));
  text = text.trim();
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    // fall through
  }
  return {
    best_guess: { location: 'Unable to determine', confidence: 0, confidence_label: 'Failed' },
    clues: {
      text_signage: 'Parse error', architecture: '', road_infrastructure: '', vegetation: '', vehicles: '',
      electrical: '', cultural: '', environment: '', people: '', brands: ''
    },
    reasoning: Array.from(text).slice(0, 1000).join(''),
    alternative_locations: [],
    key_evidence: [],
    notable_finds: 'Analysis returned unparseable response.'
  };
}

// Analysis object -> rich Telegram HTML message (same layout as the Python formatter).
export function formatAnalysis(data) {
  const bg = data.best_guess || {};
  const location = esc(bg.location ?? 'Unknown');
  const confidence = int(bg.confidence ?? 0);
  const confLabel = esc(bg.confidence_label ?? 'Unknown');
  const clues = data.clues || {};
  const reasoning = esc(data.reasoning ?? 'No reasoning provided.');
  const alternatives = Array.isArray(data.alternative_locations) ? data.alternative_locations : [];
  const keyEvidence = Array.isArray(data.key_evidence) ? data.key_evidence : [];
  const notable = esc(data.notable_finds ?? '');
  const privacyTip = esc(data.privacy_tip ?? '');

  const t = tier(confidence);
  const lines = [
    '🗺️ <b>DONTKENADOXX ANALYSIS</b>',
    '',
    '📍 <b>LOCATION IDENTIFIED</b>',
    `<code>${location}</code>`,
    `${CONFIDENCE_EMOJIS[t]} <code>${confidenceBar(confidence)}</code> <b>${confidence}% — ${confLabel}</b>`,
    `<i>${CONFIDENCE_FLAVOUR[t]} ${location}</i>`,
    '',
    SEP,
    '',
    '🔍 <b>OSINT CLUES DETECTED</b>'
  ];

  let hasClues = false;
  for (const [key, emoji, label] of CLUE_MAP) {
    const val = str(clues[key]).trim();
    if (val && !SKIP_VALUES.has(val.toLowerCase())) {
      lines.push(`\n${emoji} <b>${label}</b>`, esc(val));
      hasClues = true;
    }
  }
  if (!hasClues) lines.push('<i>No specific clues extracted.</i>');

  lines.push('', SEP, '', '🧠 <b>REASONING</b>', reasoning);

  if (keyEvidence.length) {
    lines.push('', SEP, '', '🏆 <b>KEY EVIDENCE</b>');
    for (const ev of keyEvidence) lines.push(`• ${esc(ev)}`);
  }

  if (alternatives.length) {
    lines.push('', SEP, '', '📊 <b>ALTERNATIVE LOCATIONS</b>');
    alternatives.slice(0, 3).forEach((alt, i) => {
      const altConf = int(alt?.confidence ?? 0);
      lines.push(`${MEDALS[i] ?? '•'} <b>${esc(alt?.location ?? 'Unknown')}</b>  <code>${confidenceBar(altConf, 8)}</code> ${altConf}%`);
      const reason = esc(alt?.reason ?? '');
      if (reason) lines.push(`   <i>${reason}</i>`);
    });
  }

  if (notable && !SKIP_VALUES.has(notable.toLowerCase())) {
    lines.push('', SEP, '', '🔎 <b>NOTABLE OSINT FINDS</b>', notable);
  }

  if (privacyTip && !SKIP_VALUES.has(privacyTip.toLowerCase())) {
    lines.push('', SEP, '', '🛡️ <b>PRIVACY TIP</b>', '<i>The strongest clue in this photo:</i>', `<b>${privacyTip}</b>`);
  }

  lines.push('', SEP, '<i>🤫 DontKenaDoxx • OSINT Geolocation Bot</i>');
  return lines.join('\n');
}

export function formatError(message) {
  return '❌ <b>Analysis Failed</b>\n\n' +
    `<code>${esc(Array.from(str(message)).slice(0, 300).join(''))}</code>\n\n` +
    'Try sending a clearer, higher-resolution image lah.';
}

// Telegram caps a message at 4096 characters. The Python bot could fail on a long reply; cut the reasoning first.
export function fitMessage(html, limit = 4096) {
  if (html.length <= limit) return html;
  const cut = html.slice(0, limit - 40);
  // Don't leave a half-open tag or entity behind: drop back to the last line break.
  return `${cut.slice(0, cut.lastIndexOf('\n'))}\n\n<i>… (trimmed to fit Telegram)</i>`;
}

// The image to analyse from a message: { fileId, mime } | { notImage: true } | null.
export function imageFrom(message) {
  if (message.photo?.length) return { fileId: message.photo.at(-1).file_id, mime: 'image/jpeg' };
  const d = message.document;
  const mime = str(d?.mime_type).toLowerCase();
  if (d && mime.startsWith('image/')) { // other files are ignored, as before (filters.Document.IMAGE)
    if (!IMAGE_MIMETYPES.has(mime)) return { notImage: true };
    if ((d.file_size || 0) > MAX_IMAGE_BYTES) return { tooBig: true };
    return { fileId: d.file_id, mime: mime === 'image/jpg' ? 'image/jpeg' : mime };
  }
  return null;
}
