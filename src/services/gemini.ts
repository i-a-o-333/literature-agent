import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { generateDeepSeekJSON, getDeepSeekStatus as getDSStatus } from "./deepseek";
import { KeyRotator, KeyStats } from "./keyRotator";
import { sanitizeJSON, safeParseJSON } from "../lib/jsonUtils";

// Helper to collect keys from import.meta.env
function collectKeys(): string[] {
  const envKeys: string[] = [];
  
  // 1. Check for the bulk VITE_GEMINI_KEYS provided by vite.config.ts
  const bulkKeys = (import.meta as any).env.VITE_GEMINI_KEYS;
  if (bulkKeys) {
    if (Array.isArray(bulkKeys)) {
      envKeys.push(...bulkKeys.filter(k => typeof k === 'string' && k.trim()));
    } else if (typeof bulkKeys === 'string') {
      try {
        const parsed = JSON.parse(bulkKeys);
        if (Array.isArray(parsed)) {
          envKeys.push(...parsed.filter(k => typeof k === 'string' && k.trim()));
        } else {
          envKeys.push(bulkKeys.trim());
        }
      } catch (e) {
        const split = bulkKeys.split(',').map(k => k.trim()).filter(k => k);
        envKeys.push(...split);
      }
    }
  }

  // 2. Fallback to individual keys
  const primaryKey = (import.meta as any).env.VITE_GEMINI_API_KEY;
  if (primaryKey && primaryKey.trim()) {
    envKeys.push(primaryKey.trim());
  }
  
  // 3. Check for the bulk VITE_GEMINI_API_KEYS (common alias)
  const apiBulkKeys = (import.meta as any).env.VITE_GEMINI_API_KEYS;
  if (apiBulkKeys) {
    if (Array.isArray(apiBulkKeys)) {
      envKeys.push(...apiBulkKeys.filter(k => typeof k === 'string' && k.trim()));
    } else if (typeof apiBulkKeys === 'string') {
      try {
        const parsed = JSON.parse(apiBulkKeys);
        if (Array.isArray(parsed)) {
          envKeys.push(...parsed.filter(k => typeof k === 'string' && k.trim()));
        } else {
          envKeys.push(apiBulkKeys.trim());
        }
      } catch (e) {
        const split = apiBulkKeys.split(',').map(k => k.trim()).filter(k => k);
        envKeys.push(...split);
      }
    }
  }

  // Final fallback: check for process.env.GEMINI_API_KEY
  try {
    const procKey = (process as any).env.GEMINI_API_KEY;
    if (procKey && procKey.trim()) {
      envKeys.push(procKey.trim());
    }
  } catch (e) { /* ignore */ }

  const cleanKeys = (keysList: string[]) => {
    return Array.from(new Set(keysList)).filter(k => {
      if (!k || typeof k !== 'string' || k.length < 10) return false;
      const upper = k.toUpperCase();
      if (upper.includes("TODO")) return false;
      if (upper.includes("YOUR_API_KEY")) return false;
      if (upper.includes("MY_GEMINI_KEY")) return false;
      if (upper.includes("GEMINI_API_KEY")) return false;
      if (upper.includes("INSERT_KEY")) return false;
      if (upper.includes("REPLACE_WITH")) return false;
      return true;
    });
  };

  const uniqueEnvKeys = cleanKeys(envKeys);

  // User-provided keys as fallback (from chat) if no env keys are supplied
  const userProvidedKeys: string[] = [
    "AIzaSyAscE7qpO5IZcjIctbyxYZ3ERQJdxRSgnk",
    "AIzaSyCxPE-uP8CUVv_tOKPkOXF3ZPSRcxoE0oo",
    "AIzaSyBZjETHyNk9QI4iXNGMec7VwHTX2110kmQ",
    "AIzaSyDpn0RohyZaVVVY7CEPcKhr3-TWdMQeKrE",
    "AIzaSyDF2laJ6hy875h17wrZIg-G6UxLJDv-XRY",
    "AIzaSyCobkYzeueivS6v1R00vn6JkMVFOtednfc",
    "AIzaSyBpvIXZ2IBsaPcFkDU_mxovCUBqmHLRlNo",
    "AIzaSyDoLJXORMkjqJhTHhLkb2E39KQZe4fmrBc",
    "AIzaSyAI94H0iG_c-0gvvts9r92DfDKad4owHQI",
    "AIzaSyAYpPN8NaBB8fJrK58kHcRPxyQUP1BJBjE",
    "AIzaSyDjyuv7xlDtSHl3Jzhxg0rMpoAxiWzcB4g",
    "AIzaSyD3x7bWHqFSoYojS3G7hsd1c6RL3WdxzWg",
    "AIzaSyCsoqAaQj0wToGXLoK8MQY9dQlSNBf6aNU",
    "AIzaSyBRDm23IIGu1HEHCTIAy6_dlCHVBa4AEfQ",
    "AIzaSyBdb_oz3bGwLZC2eeXYZkA1t8g0Yd1DL_0",
    "AIzaSyBaEfsn5Ray8aeMwufaXRccRsmN0dapfjw",
    "AIzaSyBteVlremEpfDDAvIhWktEJVnte3RK4Uj4",
    "AIzaSyBow6z69tN1M2TCO54TA1nrLooiRMIuT1o",
    "AIzaSyCEQDWfVI3kWdIcAWMHkRDTWrMS3srx8yE",
    "AIzaSyAd_UMBF6PH82pL3c6vl4JFtB_xpqUyU3Y",
    "AIzaSyAZ62qaQAI1hTq3zhOSgyiev1USx_t7u4c",
    "AIzaSyB5Te5obYowQRbVXPqagW0fzOPNwRl7jcc",
    "AIzaSyCkgbfegyDfjBtwyLFcBUoqOGhpQy6kzHI",
    "AIzaSyDbLE7loopdKMBPqDWaS-Uakz8Z_bk55wE",
    "AIzaSyALO7hcpcNpN8eYMmBvDy1hdwwn4J6Z450",
    "AIzaSyCeSYcC3zuOAAHYuCjq8gcsnPReEflIXxY",
    "AIzaSyBgzg0OMzjR38Rmurfr535xHbTjMDigYoI",
    "AIzaSyA7N2DTMf8AUUagRqvtvMfOKCkrp1wuIJc",
    "AIzaSyBCixgCeBfR1oL4fHA2YmATfwfr8B6Xkac"
  ];
  const uniqueFallbackKeys = cleanKeys(userProvidedKeys);
  const allKeys = Array.from(new Set([...uniqueEnvKeys, ...uniqueFallbackKeys]));
  
  if (allKeys.length > 0) {
    console.log(`[Gemini] Using ${allKeys.length} total API keys (environment + fallbacks) for rotation.`);
    return allKeys;
  }

  console.warn(`[Gemini] NO API KEYS COLLECTED!`);
  return [];
}

const allGeminiKeys = collectKeys();
const rotator = new KeyRotator(allGeminiKeys, 'gemini', {
  minConcurrencyPerKey: 1,
  maxConcurrencyPerKey: 4,
  maxConcurrencyTotal: Math.max(100, allGeminiKeys.length * 2),
  baseCooldownMs: 15000,
  maxRetries: Math.max(20, allGeminiKeys.length), // Try at least 20 times or once per key
  circuitBreakerThreshold: 5,
  hedgingThresholdMs: 8000,
  enableHedging: true
});

export function getGeminiStatus() {
  const status = rotator.getStatus();
  const now = Date.now();
  // Hard quota is now 1 hour, so we check for cooldowns > 10 mins
  const hardQuota = status.stats.filter(s => s.cooldownUntil > now + (10 * 60 * 1000)).length;
  
  return { 
    ...status, 
    hardQuota,
    totalRetries: status.stats.reduce((acc, s) => acc + s.failureCount, 0)
  };
}

export function resetGeminiStatus() {
  rotator.reset();
  console.log("[Gemini] API status and rotation state reset.");
}

export function updateGeminiKeys(newKeys: string[]) {
  if (!newKeys || newKeys.length === 0) return;
  const unique = Array.from(new Set([...allGeminiKeys, ...newKeys])).filter(k => k && k.length > 10);
  rotator.updateKeys(unique);
  console.log(`[Gemini] Updated key pool. Total unique keys: ${unique.length}`);
}

const geminiErrorHandler = (error: any, stats: KeyStats) => {
  let message = error.message || "";
  let status = error.status || 0;
  
  if (message.startsWith("{") && message.endsWith("}")) {
    try {
      const parsed = JSON.parse(message);
      if (parsed.error && parsed.error.code) {
        status = parsed.error.code;
        message = parsed.error.message || message;
      }
    } catch (e) { /* ignore */ }
  }
  
  if (message.includes("PRO_RATE_LIMIT")) {
    return { retry: false };
  }
  
  const isRateLimit = status === 429 || message.includes("429") || message.includes("RESOURCE_EXHAUSTED") || message.toLowerCase().includes("quota") || message.toLowerCase().includes("rate limit");
  const isAuthError = status === 401 || (status === 400 && message.includes("API_KEY_INVALID")) || message.toLowerCase().includes("invalid api key");
  const isTransientError = [500, 502, 503, 504].includes(status) || message.includes("500") || message.includes("502") || message.includes("503") || message.includes("504") || message.toLowerCase().includes("internal error") || message.toLowerCase().includes("overloaded") || message.toLowerCase().includes("bad gateway");
  const isSafetyError = status === 400 && (message.toLowerCase().includes("safety") || message.toLowerCase().includes("blocked"));
  const isTimeout = message.toLowerCase().includes("timeout") || message.toLowerCase().includes("deadline");

  if (isAuthError) return { retry: true, fatal: true };
  
  if (isRateLimit) {
    const isHardQuota = message.toLowerCase().includes("billing") || 
                       message.toLowerCase().includes("plan") || 
                       message.toLowerCase().includes("daily limit") || 
                       message.toLowerCase().includes("budget") ||
                       message.toLowerCase().includes("current quota") ||
                       message.toLowerCase().includes("exceeded your current quota");
    
    // Hard quota cooldown: 1 hour. Transient rate limit: 30s.
    return { retry: true, cooldownMs: isHardQuota ? 60 * 60 * 1000 : 30000 };
  }

  if (isTimeout) return { retry: true, cooldownMs: 1000 };
  if (isTransientError) return { retry: true, cooldownMs: 5000 };
  if (isSafetyError) return { retry: false };

  return { retry: true, cooldownMs: 2000 };
};

async function withRetry<T>(fn: (ai: GoogleGenAI) => Promise<T>): Promise<T> {
  return rotator.execute(async (apiKey) => {
    const ai = new GoogleGenAI({ apiKey });
    return await fn(ai);
  }, geminiErrorHandler);
}

export async function embedText(text: string): Promise<number[]> {
  const results = await embedTexts([text]);
  return results[0];
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  
  // Choose the best key from the rotator if available
  const stats = rotator.getStatus();
  const bestKeyStats = stats.stats.find(s => !s.isFailed && s.cooldownUntil <= Date.now());
  const clientKey = bestKeyStats ? bestKeyStats.key : undefined;

  try {
    const srvResponse = await fetch("/api/llm/embed-texts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        texts,
        key: clientKey
      })
    });

    if (srvResponse.ok) {
      const data = await srvResponse.json();
      if (Array.isArray(data.embeddings)) {
        return data.embeddings;
      }
    }
    throw new Error(`Server returned status ${srvResponse.status}`);
  } catch (srvError) {
    console.warn("[Gemini Client] Server embedding failed, trying local client fallback:", srvError);
    
    // Fallback: local client-side batching representation
    const BATCH_SIZE = 100;
    const batches: string[][] = [];
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      batches.push(texts.slice(i, i + BATCH_SIZE));
    }
    
    const results = await Promise.all(batches.map(batch => 
      withRetry(async (ai) => {
        return await withTimeout(
          (async () => {
            const response = await ai.models.embedContent({
              model: 'gemini-embedding-2-preview',
              contents: batch,
            });
            return response.embeddings.map(e => e.values);
          })(),
          30000
        );
      })
    ));
    
    return results.flat();
  }
}

export { sanitizeJSON };

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: any;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  
  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId);
    return result;
  } catch (error: any) {
    clearTimeout(timeoutId);
    throw error;
  }
}

export async function generateJSON<T>(prompt: string, systemInstruction?: string, model: string = "gemini-3.5-flash"): Promise<T> {
  const dsStatus = getDSStatus();

  // Professional fallback logic: DeepSeek -> Gemini Pro -> Gemini Flash
  if (dsStatus.available > 0 && !model.includes("pro")) {
    try {
      return await generateDeepSeekJSON<T>(prompt, systemInstruction);
    } catch (e) {
      console.warn("[LLM] DeepSeek failed, falling back to Gemini:", e);
    }
  }

  // Choose the best key from the rotator if available
  const stats = rotator.getStatus();
  const bestKeyStats = stats.stats.find(s => !s.isFailed && s.cooldownUntil <= Date.now());
  const clientKey = bestKeyStats ? bestKeyStats.key : undefined;

  try {
    const srvResponse = await fetch("/api/llm/generate-json", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt,
        systemInstruction,
        model,
        key: clientKey
      })
    });

    if (srvResponse.ok) {
      const data = await srvResponse.json();
      return safeParseJSON<T>(data.text);
    }
    let errorText = `Server returned status ${srvResponse.status}`;
    try {
      const errJson = await srvResponse.json();
      if (errJson && errJson.error) {
        errorText = errJson.error;
      }
    } catch { /* ignored */ }
    throw new Error(errorText);
  } catch (srvError: any) {
    console.warn("[Gemini Client] Server generate-json failed, trying local client fallback:", srvError);

    try {
      const text = await withRetry(async (ai) => {
        return await withTimeout(
          (async () => {
            try {
              const response = await ai.models.generateContent({
                model,
                contents: prompt,
                config: { 
                  systemInstruction,
                  responseMimeType: "application/json",
                  maxOutputTokens: 16384,
                  thinkingConfig: {
                    thinkingLevel: model.includes("pro") ? ThinkingLevel.HIGH : ThinkingLevel.LOW
                  }
                },
              });
              return response.text || "{}";
            } catch (err: any) {
              const msg = (err.message || "").toLowerCase();
              const status = err.status || 0;
              const isRateLimit = status === 429 || msg.includes("429") || msg.includes("resource_exhausted") || msg.includes("quota") || msg.includes("rate limit");
              if (model.includes("pro") && isRateLimit) {
                throw new Error("PRO_RATE_LIMIT");
              }
              throw err;
            }
          })(),
          45000 // 45s timeout for LLM generation
        );
      });

      try {
        return safeParseJSON<T>(text);
      } catch (e) {
        console.error("[Gemini] Failed to parse or predict JSON. Raw response:", text);
        throw new Error(`Invalid JSON response from Gemini: ${e instanceof Error ? e.message : String(e)}`);
      }
    } catch (error: any) {
      const msg = error.message || String(error);
      const isQuotaError = msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("rate limit") || msg.includes("No available keys");
      
      if ((model.includes("pro") && isQuotaError) || msg.includes("PRO_RATE_LIMIT")) {
        console.warn(`[Gemini] Pro model rate limited or bypassed, falling back to gemini-3.5-flash...`);
        return generateJSON<T>(prompt, systemInstruction, "gemini-3.5-flash");
      }
      
      if (model === "gemini-3.5-flash" && isQuotaError) {
        console.warn(`[Gemini] gemini-3.5-flash rate limited or quota exceeded, falling back to gemini-2.5-flash...`);
        return generateJSON<T>(prompt, systemInstruction, "gemini-2.5-flash");
      }
      throw error;
    }
  }
}

export async function generateText(prompt: string, systemInstruction?: string): Promise<string> {
  const dsStatus = getDSStatus();

  if (dsStatus.available > 0) {
    console.log("[LLM] Using DeepSeek (preferred)...");
    try {
      const result = await generateDeepSeekJSON<{ response: string }>(
        prompt + "\n\nReturn your response in a JSON object with a 'response' key.",
        systemInstruction
      );
      return result.response;
    } catch (e) {
      console.error("[LLM] DeepSeek text failed, falling back to Gemini:", e);
    }
  }

  // Choose the best key from the rotator if available
  const stats = rotator.getStatus();
  const bestKeyStats = stats.stats.find(s => !s.isFailed && s.cooldownUntil <= Date.now());
  const clientKey = bestKeyStats ? bestKeyStats.key : undefined;

  try {
    const srvResponse = await fetch("/api/llm/generate-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt,
        systemInstruction,
        model: "gemini-3.5-flash",
        key: clientKey
      })
    });

    if (srvResponse.ok) {
      const data = await srvResponse.json();
      return data.text || "";
    }
    let errorText = `Server returned status ${srvResponse.status}`;
    try {
      const errJson = await srvResponse.json();
      if (errJson && errJson.error) {
        errorText = errJson.error;
      }
    } catch { /* ignored */ }
    throw new Error(errorText);
  } catch (srvError: any) {
    console.warn("[Gemini Client] Server generate-text failed, trying local client fallback:", srvError);

    try {
      return await withRetry(async (ai) => {
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: { 
            systemInstruction,
            maxOutputTokens: 16384,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW
            }
          },
        });
        return response.text || "";
      });
    } catch (fallbackErr: any) {
      const msg = fallbackErr.message || String(fallbackErr);
      const isQuotaError = msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("rate limit") || msg.includes("No available keys");
      
      if (isQuotaError) {
        console.warn("[Gemini] generateText hit quota on gemini-3.5-flash, trying fallback to gemini-2.5-flash...");
        try {
          const fbResponse = await fetch("/api/llm/generate-text", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt,
              systemInstruction,
              model: "gemini-2.5-flash",
              key: clientKey
            })
          });
          if (fbResponse.ok) {
            const fbData = await fbResponse.json();
            return fbData.text || "";
          }
        } catch (e) {
          console.error("Internal fallback failed:", e);
        }
      }
      throw fallbackErr;
    }
  }
}
