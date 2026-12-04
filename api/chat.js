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
      return new Response(JSON.stringify({ status: "WikiBook Edge API Active" }), {
        status: 200,
        headers: corsHeaders,
      });
    }

    let payload = JSON.parse(rawBody);

    if (Array.isArray(payload.messages)) {
      const sys = payload.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
      const others = payload.messages.filter((m) => m.role !== "system");
      if (sys && others.length > 0) {
        others[0].content = `Instructions:\n${sys}\n\nTask:\n${others[0].content}`;
      }
      payload.messages = others;
    }

    payload.model = "openrouter/free";
    delete payload.reasoning;
    payload.max_tokens = 2500;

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

    if (!msg || !msg.content) {
      return new Response(JSON.stringify({ error: { message: "OpenRouter Raw: " + JSON.stringify(data).slice(0, 200) } }), {
        status: 502,
        headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify(data), { status: 200, headers: corsHeaders });
  } catch (err) {
    return new Response(JSON.stringify({ error: { message: err.message } }), {
      status: 500,
      headers: corsHeaders,
    });
  }
                                          }
      
