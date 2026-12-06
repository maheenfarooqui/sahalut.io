export class ProviderError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// AI API ko JSON POST karta hai (timeout ke saath). Node 18+ ka built-in fetch use hota hai.
export async function postJson(url, body, headers = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      /* non-JSON error page */
    }

    if (!res.ok) {
      throw new ProviderError(res.status, data?.error?.message || text.slice(0, 200) || res.statusText);
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") throw new ProviderError(504, "AI request timed out");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
