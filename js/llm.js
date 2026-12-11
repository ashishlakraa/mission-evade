// LLM client used by the learner after each run. Open-weight models only.
//
// Providers:
//   huggingface — calls the Hugging Face router (OpenAI-compatible chat completions) with the
//                 admin's own HF access token; the router picks a provider that serves the model
//
// The token entered at /admin stays in that browser's localStorage only.

export const HF_ROUTER_URL = 'https://router.huggingface.co/v1/chat/completions';
export const DEFAULT_OPEN_MODEL = 'Qwen/Qwen3.5-9B:cheapest';   // ":cheapest" lets the router pick the cheapest provider

export const PROVIDERS = {
  local:       { label: 'Local learner (no LLM)', needsKey: false },
  huggingface: { label: 'Open model (Hugging Face)', needsKey: true, defaultModel: DEFAULT_OPEN_MODEL },
};

export function isConfigured(s) {
  const p = PROVIDERS[s.provider];
  if (!p || s.provider === 'local') return false;
  if (p.needsKey && !s.apiKey) return false;
  return true;
}

// Time limits. In the game the player waits on the run card, so a slow reply is dropped after
// GAME_TIMEOUT_MS and the local learner adapts the guards instead (see proposeAdaptation).
// Scripts that measure the LLM itself can allow longer.
export const GAME_TIMEOUT_MS = 12000;
export const SCRIPT_TIMEOUT_MS = 45000;
export const MAX_TOKENS = 400;   // game replies are 195–324 tokens (scripts/a7-results.md, item 5)

export async function callLLM(settings, system, prompt, { timeoutMs = SCRIPT_TIMEOUT_MS, maxTokens = MAX_TOKENS } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = performance.now();
  const model = settings.model || PROVIDERS[settings.provider]?.defaultModel || '';
  try {
    let text, usage = null;
    if (settings.provider === 'huggingface') {
      const res = await fetch(HF_ROUTER_URL, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.apiKey}` },
        body: JSON.stringify({
          model, max_tokens: maxTokens, temperature: 0.3,
          reasoning_effort: 'none',   // no reasoning output: it would use up the tokens before the answer
          messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) throw new Error(`Hugging Face returned ${res.status}: ${await shortBody(res)}`);
      const j = await res.json();
      text = j.choices?.[0]?.message?.content || '';
      usage = { tokens: j.usage?.completion_tokens ?? null, finish: j.choices?.[0]?.finish_reason ?? null };
    } else {
      throw new Error('No LLM provider selected');
    }
    return { text, ms: Math.round(performance.now() - t0), model, usage };
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`No reply within ${timeoutMs / 1000} s`);
    if (e instanceof TypeError) throw new Error('Network request blocked or failed (check the token or the connection)');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function shortBody(res) {
  try { return (await res.text()).slice(0, 160); } catch { return ''; }
}

// Pull the first JSON object out of a model reply (handles ```json fences and stray prose).
// Reasoning models (Qwen3 and others) may wrap their thoughts in <think>…</think> first.
export function extractJson(text) {
  text = String(text).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  try { return JSON.parse(text); } catch { /* fall through */ }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('Reply contained no JSON object');
  return JSON.parse(text.slice(start, end + 1));
}
