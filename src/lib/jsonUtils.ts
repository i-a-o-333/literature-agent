
import { jsonrepair } from 'jsonrepair';

/**
 * Professional JSON sanitization utility.
 * Handles common LLM errors like trailing commas, improper escaping, and markdown blocks.
 */
export function sanitizeJSON(text: string): string {
  if (!text) return "";
  
  let cleaned = text.trim();
  
  // 1. Remove markdown code blocks if present
  const jsonMatch = cleaned.match(/```json\n?([\s\S]*?)\n?```/);
  if (jsonMatch) {
    cleaned = jsonMatch[1];
  } else {
    // Try to find the first '{' or '[' and last '}' or ']'
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    
    let start = -1;
    if (firstBrace !== -1 && firstBracket !== -1) {
      start = Math.min(firstBrace, firstBracket);
    } else {
      start = firstBrace !== -1 ? firstBrace : firstBracket;
    }
    
    let end = -1;
    if (lastBrace !== -1 && lastBracket !== -1) {
      end = Math.max(lastBrace, lastBracket);
    } else {
      end = lastBrace !== -1 ? lastBrace : lastBracket;
    }
    
    if (start !== -1 && end !== -1) {
      cleaned = cleaned.slice(start, end + 1);
    }
  }

  // 2. Use jsonrepair for robust cleanup
  try {
    cleaned = jsonrepair(cleaned);
  } catch (e) {
    console.warn("[JSON] jsonrepair failed, falling back to manual cleanup:", e);
    // Manual fallback for very broken JSON
    cleaned = cleaned
      .replace(/,\s*([}\]])/g, '$1') // Remove trailing commas
      .replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""); // Remove comments
  }

  return cleaned.trim();
}

export function safeParseJSON<T>(text: string, fallback?: T): T {
  if (!text) return fallback as T;
  
  try {
    const sanitized = sanitizeJSON(text);
    return JSON.parse(sanitized) as T;
  } catch (e) {
    console.error("[JSON] Failed to parse sanitized JSON:", e);
    
    // Prediction/Extraction Logic:
    // If it's a simple object with known keys, we can try to extract them with regex
    // This is a "best effort" prediction of what the LLM meant.
    
    // 1. Try to fix "Bad escaped character" manually if jsonrepair failed
    try {
      const manualFix = text
        .replace(/\\([^"\\\/bfnrtu])/g, '$1') // Remove invalid escapes
        .replace(/\\u([^0-9a-fA-F]{4})/g, 'u$1'); // Fix invalid unicode
      const sanitized = sanitizeJSON(manualFix);
      return JSON.parse(sanitized) as T;
    } catch (e2) {
      // 2. If still failing, try to extract key-value pairs for simple objects
      // This is very basic but can save some simple responses
      if (text.includes('{') && text.includes('}')) {
        try {
          const extracted: any = {};
          const kvRegex = /"([^"]+)":\s*("(?:[^"\\]|\\.)*"|\d+(?:\.\d+)?|true|false|null)/g;
          let match;
          while ((match = kvRegex.exec(text)) !== null) {
            const key = match[1];
            let value: any = match[2];
            if (value.startsWith('"')) {
              value = value.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, '\n');
            } else if (value === 'true') value = true;
            else if (value === 'false') value = false;
            else if (value === 'null') value = null;
            else value = Number(value);
            extracted[key] = value;
          }
          if (Object.keys(extracted).length > 0) {
            console.warn("[JSON] Successfully predicted/extracted partial data from broken JSON.");
            return extracted as T;
          }
        } catch (e3) { /* ignore extraction failure */ }
      }

      // 3. Section-based extraction for research reports (last resort)
      const sections = ['topic', 'abstract', 'introduction', 'methodology', 'experiment', 'results', 'discussion', 'conclusion', 'references'];
      const extractedSections: any = {};
      for (const section of sections) {
        try {
          const sectionRegex = new RegExp(`"${section}"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*"|[\\s\\S]*?)(?:,\\s*"|\\s*})`, 'i');
          const match = text.match(sectionRegex);
          if (match) {
            let value = match[1].trim();
            if (value.startsWith('"')) {
              value = value.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, '\n');
            }
            extractedSections[section] = value;
          }
        } catch (e4) { /* ignore section failure */ }
      }
      if (Object.keys(extractedSections).length > 0) {
        console.warn("[JSON] Successfully extracted sections from broken JSON.");
        return extractedSections as T;
      }
    }

    if (fallback !== undefined) return fallback;
    throw new Error(`Failed to parse or predict JSON response: ${e instanceof Error ? e.message : String(e)}`);
  }
}
