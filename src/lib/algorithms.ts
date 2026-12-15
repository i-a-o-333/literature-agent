
/**
 * Deterministic algorithms to replace unnecessary LLM API calls.
 */

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'from', 'by', 'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just', 'don', 'should', 'now', 'using', 'based', 'approach', 'method', 'study', 'research', 'paper', 'results', 'analysis', 'data', 'model', 'system', 'performance', 'evaluation', 'proposed', 'novel', 'new', 'impact', 'high', 'low', 'large', 'small', 'different', 'various', 'several', 'many', 'much', 'very', 'often', 'usually', 'always', 'never'
]);

/**
 * Extracts key technical terms from a topic or text without an LLM.
 */
export function extractKeywords(text: string, count: number = 4): string[] {
  if (!text) return [];
  
  // Clean and split
  const words = text.toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 3 && !STOP_WORDS.has(w));
  
  // Count frequencies
  const freq: Record<string, number> = {};
  words.forEach(w => {
    freq[w] = (freq[w] || 0) + 1;
  });
  
  // Sort by frequency, then by length (longer words are often more technical)
  return Object.keys(freq)
    .sort((a, b) => {
      if (freq[b] !== freq[a]) return freq[b] - freq[a];
      return b.length - a.length;
    })
    .slice(0, count);
}

/**
 * Calculates a simple overlap score between two texts to avoid LLM checks on irrelevant content.
 */
export function calculateKeywordOverlap(textA: string, textB: string): number {
  if (!textA || !textB) return 0;
  
  const getSignificantWords = (t: string) => new Set(
    t.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !STOP_WORDS.has(w))
  );

  const wordsA = getSignificantWords(textA);
  const wordsB = getSignificantWords(textB);
  
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  
  let overlap = 0;
  wordsA.forEach(w => {
    if (wordsB.has(w)) overlap++;
  });
  
  // Return Jaccard-like score specialized for relevance
  return overlap / Math.sqrt(wordsA.size * wordsB.size);
}

/**
 * Calculates cosine similarity between two numerical vectors.
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  let mA = 0;
  let mB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    mA += vecA[i] * vecA[i];
    mB += vecB[i] * vecB[i];
  }
  mA = Math.sqrt(mA);
  mB = Math.sqrt(mB);
  if (mA === 0 || mB === 0) return 0;
  return dotProduct / (mA * mB);
}

/**
 * Selects a diverse set of top papers based on pre-calculated semantic scores.
 */
export function selectDiverseTopPapers(papers: any[], count: number = 8): any[] {
  if (papers.length <= count) return papers;
  
  // Sort by score first
  const sorted = [...papers].sort((a, b) => (b.score || 0) - (a.score || 0));
  
  const selected: any[] = [];
  const selectedTitles: string[] = [];
  
  for (const paper of sorted) {
    if (selected.length >= count) break;
    
    // Simple diversity check: check if title has high overlap with already selected titles
    const titleWords = new Set(paper.title.toLowerCase().split(/\s+/).filter(w => w.length > 3));
    
    let isTooSimilar = false;
    for (const selectedTitle of selectedTitles) {
      const otherWords = selectedTitle.toLowerCase().split(/\s+/);
      let overlap = 0;
      for (const word of otherWords) {
        if (word.length > 3 && titleWords.has(word)) overlap++;
      }
      
      // If more than 40% of words overlap, it might be too similar (e.g., same series of papers)
      if (overlap / Math.max(titleWords.size, otherWords.length) > 0.4) {
        isTooSimilar = true;
        break;
      }
    }
    
    if (!isTooSimilar || selected.length < count / 2) { // Allow some similarity if we don't have enough papers
      selected.push(paper);
      selectedTitles.push(paper.title);
    }
  }
  
  // If we didn't get enough due to diversity, just fill up with the next best ones
  if (selected.length < count) {
    for (const paper of sorted) {
      if (selected.length >= count) break;
      if (!selected.find(p => p.title === paper.title)) {
        selected.push(paper);
      }
    }
  }
  
  return selected;
}

/**
 * Validates experiment results using statistical heuristics.
 */
export function validateExperimentResults(hypothesis: any, result: any): { isValid: boolean; feedback: string } {
  const accuracy = result.accuracy || 0;
  const f1 = result.f1Score || 0;
  
  // Heuristic: If accuracy or F1 is very low, it's likely invalid
  if (accuracy < 0.4 && f1 < 0.4) {
    return {
      isValid: false,
      feedback: `The experimental results are poor (Accuracy: ${accuracy.toFixed(2)}, F1: ${f1.toFixed(2)}). This suggests the hypothesis might be flawed or the methodology needs significant adjustment.`
    };
  }
  
  // Check against baselines if available
  if (result.baselines && Array.isArray(result.baselines) && result.baselines.length > 0) {
    const bestBaseline = Math.max(...result.baselines.map((b: any) => b.accuracy || 0));
    const improvement = accuracy - bestBaseline;
    
    if (improvement < -0.05) {
      return {
        isValid: false,
        feedback: `The proposed method performed significantly worse than the best baseline (${(bestBaseline * 100).toFixed(1)}% vs ${(accuracy * 100).toFixed(1)}%). The hypothesis is likely not supported by the current data.`
      };
    }
    
    if (improvement < 0.01) {
      return {
        isValid: true,
        feedback: `The results show marginal improvement over baselines. While the hypothesis is technically supported, the significance is low. Consider further refinement.`
      };
    }
    
    return {
      isValid: true,
      feedback: `The results strongly support the hypothesis, showing a ${(improvement * 100).toFixed(1)}% improvement over the best baseline. The methodology appears robust.`
    };
  }
  
  // If no baselines, use absolute thresholds
  if (accuracy > 0.7 || f1 > 0.7) {
    return {
      isValid: true,
      feedback: `The results show high performance (Accuracy: ${accuracy.toFixed(2)}), supporting the core claims of the hypothesis.`
    };
  }
  
  return {
    isValid: true,
    feedback: `The results show moderate performance. The hypothesis is partially supported, but further validation with more complex datasets is recommended.`
  };
}
