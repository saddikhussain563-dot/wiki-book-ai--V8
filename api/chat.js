export const config = {
  runtime: "edge",
};

export default async function handler(req) {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: { message: "Vercel-এ OPENROUTER_API_KEY সেভ করা নেই!" } }), {
      status: 500,
      headers: corsHeaders,
    });
  }

  try {
    const rawBody = await req.text();
    if (!rawBody) {
      return new Response(JSON.stringify({ status: "WikiBook Multi-Model API Active" }), {
        status: 200,
        headers: corsHeaders,
      });
    }

    let basePayload = JSON.parse(rawBody);

    if (Array.isArray(basePayload.messages)) {
      const sys = basePayload.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
      const others = basePayload.messages.filter((m) => m.role !== "system");
      if (sys && others.length > 0) {
        others[0].content = `Instructions:\n${sys}\n\nTask:\n${others[0].content}`;
      }
      basePayload.messages = others;
    }

    delete basePayload.reasoning;
    basePayload.max_tokens = 2500;

    // একাধিক সক্রিয় ফ্রি মডেল পরপর চেষ্টা করা
    const models = [
      "google/gemma-3-27b-it:free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "openrouter/free"
    ];

    let lastError = "";
    for (const model of models) {
      const payload = { ...basePayload, model };
      const response = await fetch("https://openrouter.ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "HTTP-Referer": "https://vercel.app",
          "X-Title": "WikiBook AI V8 Pro",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      const msg = data?.choices?.[0]?.message;
      if (response.ok && msg && msg.content) {
        return new Response(JSON.stringify(data), { status: 200, headers: corsHeaders });
      }
      lastError = data?.error?.message || JSON.stringify(data).slice(0, 150);
    }

    return new Response(JSON.stringify({ error: { message: "All models busy: " + lastError } }), {
      status: 502,
      headers: corsHeaders,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: { message: err.message } }), {
      status: 500,
      headers: corsHeaders,
    });
  }
  }
        
