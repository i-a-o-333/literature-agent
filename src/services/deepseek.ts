import { KeyRotator, KeyStats } from "./keyRotator";
import { sanitizeJSON, safeParseJSON } from "../lib/jsonUtils";

function collectDeepSeekKeys(): string[] {
  const envKeys: string[] = [];
  
  // 1. Check for the bulk VITE_DEEPSEEK_KEYS provided by vite.config.ts
  const bulkKeys = (import.meta as any).env.VITE_DEEPSEEK_KEYS;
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

  // 2. Fallback to individual keys (Vite static access)
  const primaryKey = (import.meta as any).env.VITE_DEEPSEEK_API_KEY;
  if (primaryKey && primaryKey.trim() && !primaryKey.includes("TODO")) {
    envKeys.push(primaryKey.trim());
  }

  // 3. Check for DEEPSEEK_KEYS (common alias)
  const dsBulkKeys = (import.meta as any).env.DEEPSEEK_KEYS;
  if (dsBulkKeys) {
    if (Array.isArray(dsBulkKeys)) {
      envKeys.push(...dsBulkKeys.filter(k => typeof k === 'string' && k.trim()));
    } else if (typeof dsBulkKeys === 'string') {
      try {
        const parsed = JSON.parse(dsBulkKeys);
        if (Array.isArray(parsed)) {
          envKeys.push(...parsed.filter(k => typeof k === 'string' && k.trim()));
        }
      } catch (e) {
        const split = dsBulkKeys.split(',').map(k => k.trim()).filter(k => k);
        envKeys.push(...split);
      }
    }
  }

  // 4. Check for OPENROUTER_API_KEY (common source of sk-or- keys)
  const orKey = (import.meta as any).env.VITE_OPENROUTER_API_KEY || (import.meta as any).env.OPENROUTER_API_KEY;
  if (orKey && orKey.trim() && !orKey.includes("TODO")) {
    envKeys.push(orKey.trim());
  }

  const cleanKeys = (keysList: string[]) => {
    return Array.from(new Set(keysList)).filter(k => {
      if (!k || typeof k !== 'string' || k.length < 10) return false;
      const upper = k.toUpperCase();
      if (upper.includes("TODO")) return false;
      if (upper.includes("YOUR_API_KEY")) return false;
      if (upper.includes("DEEPSEEK_API_KEY")) return false;
      if (upper.includes("INSERT_KEY")) return false;
      if (upper.includes("REPLACE_WITH")) return false;
      return true;
    });
  };

  const uniqueEnvKeys = cleanKeys(envKeys);

  // User-provided keys are securely managed server-side. Local user-provided keys are empty by default.
  const userProvidedKeys: string[] = [];
  const uniqueFallbackKeys = cleanKeys(userProvidedKeys);
  const allKeys = Array.from(new Set([...uniqueEnvKeys, ...uniqueFallbackKeys]));
  
  if (allKeys.length > 0) {
    console.log(`[LLM:Fallback] Using ${allKeys.length} total API keys (environment + fallbacks) for rotation.`);
    return allKeys;
  }

  console.warn(`[LLM:Fallback] NO API KEYS COLLECTED!`);
  return [];
}

const allDeepSeekKeys = collectDeepSeekKeys();
const rotator = new KeyRotator(allDeepSeekKeys, 'deepseek', {
  minConcurrencyPerKey: 1,
  maxConcurrencyPerKey: 4,
  maxConcurrencyTotal: Math.max(50, allDeepSeekKeys.length * 2),
  baseCooldownMs: 30000,
  maxRetries: Math.max(10, allDeepSeekKeys.length),
  circuitBreakerThreshold: 5,
  hedgingThresholdMs: 12000, // LLMs can be slow sometimes
  enableHedging: true
});

export function getDeepSeekStatus() {
  return rotator.getStatus();
}

export function resetDeepSeekStatus() {
  rotator.reset();
}

export function updateDeepSeekKeys(newKeys: string[]) {
  if (!newKeys || newKeys.length === 0) return;
  const unique = Array.from(new Set([...allDeepSeekKeys, ...newKeys])).filter(k => k && k.length > 10);
  rotator.updateKeys(unique);
  console.log(`[DeepSeek] Updated key pool. Total unique keys: ${unique.length}`);
}

const deepSeekErrorHandler = (error: any, stats: KeyStats) => {
  const status = error.status || 0;
  const message = (error.message || "").toLowerCase();

  const isAuth = status === 401 || status === 403 || 
                (status === 400 && message.includes("invalid api key")) ||
                message.includes("unauthorized") || message.includes("user not found") || 
                message.includes("authentication fails") || message.includes("credentials");

  const isRate = status === 429 || message.includes("429") || 
                message.includes("rate limit") || message.includes("quota") || 
                message.includes("too many requests") || message.includes("insufficient_balance");

  if (isAuth) return { retry: true, fatal: true };
  if (isRate) return { retry: true, cooldownMs: 60000 };
  
  return { retry: true, cooldownMs: 5000 };
};

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const result = await promise;
    clearTimeout(id);
    return result;
  } catch (error: any) {
    clearTimeout(id);
    if (error.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  }
}

export async function generateDeepSeekJSON<T>(prompt: string, systemInstruction?: string): Promise<T> {
  const status = rotator.getStatus();
  
  if (status.total === 0) {
    // No custom client keys configured. Directly call server-side proxy which holds the secure key rotation pool
    const response = await fetch("/api/llm/generate-deepseek", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        systemInstruction
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || response.statusText);
    }

    const data = await response.json();
    return safeParseJSON<T>(data.text);
  }

  // If client-provided custom keys exist, run them through local rotator and proxy them
  return rotator.execute(async (apiKey) => {
    const response = await fetch("/api/llm/generate-deepseek", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        systemInstruction,
        key: apiKey
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw { status: response.status, message: errorData.error || response.statusText };
    }

    const data = await response.json();
    return safeParseJSON<T>(data.text);
  }, deepSeekErrorHandler);
}
