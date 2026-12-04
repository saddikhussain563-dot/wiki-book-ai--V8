// POST /api/chat — OpenRouter প্রক্সি (Vercel Serverless Function)
// API কী কোথাও ফাইলে লিখবেন না: Vercel → Project → Settings → Environment Variables → OPENROUTER_API_KEY
const OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';
const hits = new Map();

function modelAllowed(model) {
  if (typeof model !== 'string' || model.length > 100) return false;
  return model === 'openrouter/free' || model.endsWith(':free');   // শুধু ফ্রি মডেল — টাকা কাটবে না
}
function fail(res, status, message) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.send(JSON.stringify({ error: { message } }));
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return fail(res, 405, 'শুধু POST চলবে'); }
  if (!process.env.OPENROUTER_API_KEY) return fail(res, 500, 'OPENROUTER_API_KEY সেট করা হয়নি');

  // অন্য সাইট থেকে ব্যবহার আটকানো (একই সাইটের অনুরোধ হলে Origin-এর হোস্ট = Host)
  const origin = req.headers.origin;
  if (origin) { try { if (new URL(origin).host !== req.headers.host) return fail(res, 403, 'এই সাইটের অনুমতি নেই'); } catch (e) { return fail(res, 403, 'Origin ঠিক নয়'); } }

  // সহজ রেট-লিমিট: প্রতি IP-তে মিনিটে ৩০টি
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim(), now = Date.now();
  const rec = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (rec.length >= 30) return fail(res, 429, 'অনেক বেশি অনুরোধ, একটু পরে চেষ্টা করুন');
  rec.push(now); hits.set(ip, rec); if (hits.size > 5000) hits.clear();

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return fail(res, 400, 'JSON ঠিক নয়');
  if (!modelAllowed(body.model)) return fail(res, 400, 'এই মডেলের অনুমতি নেই (model not allowed)');
  const msgs = Array.isArray(body.messages) ? body.messages : [];
  const total = msgs.reduce((n, m) => n + (m && typeof m.content === 'string' ? m.content.length : 1e9), 0);
  if (!msgs.length || msgs.length > 4 || total > 60000 ||
      !msgs.every(m => m && ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string'))
    return fail(res, 400, 'messages ঠিক নয়');

  const payload = {
    model: body.model,
    messages: msgs.map(m => ({ role: m.role, content: m.content })),
    max_tokens: Math.min(Math.max(parseInt(body.max_tokens, 10) || 1024, 1), 4096),
  };
  let r;
  try {
    r = await fetch(OPENROUTER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.OPENROUTER_API_KEY, 'X-Title': 'WikiBook AI' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(55000),
    });
  } catch (e) { return fail(res, 504, 'AI সার্ভার সাড়া দেয়নি'); }
  res.status(r.status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.send(await r.text());
};
