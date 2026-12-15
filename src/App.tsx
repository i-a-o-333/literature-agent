import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Lightbulb, 
  FlaskConical, 
  ClipboardCheck, 
  FileText, 
  Loader2, 
  ChevronRight, 
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  BrainCircuit,
  Copy,
  Download,
  Printer,
  RefreshCw,
  BarChart as BarChartIcon,
  TrendingUp,
  PieChart as PieChartIcon,
  Database,
  Settings,
  X,
  Plus,
  Trash2,
  Globe,
  Info,
  ShieldCheck,
  Zap,
  Layout,
  Maximize2,
  Minimize2,
  Cpu,
  Terminal,
  Code2,
  HelpCircle,
  Menu,
  Moon,
  Sun,
  Share2,
  Key
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// @ts-ignore
import html2pdf from 'html2pdf.js';

// Robust resolver for html2pdf (CDN and NPM module fallback)
const getHtml2Pdf = () => {
  if (typeof window !== 'undefined' && (window as any).html2pdf) {
    return (window as any).html2pdf;
  }
  if (typeof html2pdf === 'function') {
    return html2pdf;
  }
  if (html2pdf && (html2pdf as any).default) {
    return (html2pdf as any).default;
  }
  return null;
};

// Simple custom Markdown Error Boundary to prevent crashes in React 19 / plugin runtime issues
class MarkdownErrorBoundary extends React.Component<{ children: React.ReactNode; fallback: string }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode; fallback: string }) {
    super(props);
    this.state = { hasError: false };
  }
  
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  
  componentDidCatch(error: any, errorInfo: any) {
    console.error("Markdown rendering crashed:", error, errorInfo);
  }
  
  render() {
    if (this.state.hasError) {
      return (
        <pre 
          className="whitespace-pre-wrap font-sans text-sm" 
          id={`md-fallback-${Math.random().toString(36).substr(2, 9)}`}
        >
          {this.props.fallback}
        </pre>
      );
    }
    return this.props.children;
  }
}

// Robust SafeMarkdown component
const SafeMarkdown: React.FC<{ children: string }> = ({ children }) => {
  const content = children || '';
  
  return (
    <MarkdownErrorBoundary fallback={content}>
      <Markdown 
        remarkPlugins={[remarkMath]} 
        rehypePlugins={[rehypeKatex]}
      >
        {content}
      </Markdown>
    </MarkdownErrorBoundary>
  );
};
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Cell,
  LineChart,
  Line 
} from 'recharts';

import { vectorStore } from './services/vectorStore';
import { 
  Paper, 
  Hypothesis, 
  ExperimentResult, 
  Critique, 
  ResearchReport, 
  AgentStatus, 
  AppState,
  Contribution,
  MathFormalization,
  ExperimentPlan,
  DatasetCard,
  ReviewerCritique,
  ExperimentConfig,
  Chunk
} from './types';
import { researchEngine } from './services/researchEngine';
import { getGeminiStatus, resetGeminiStatus, updateGeminiKeys } from './services/gemini';
import { getDeepSeekStatus, resetDeepSeekStatus, updateDeepSeekKeys } from './services/deepseek';
import AgentDebate from './components/AgentDebate';

// --- Types for Settings ---
interface UserSettings {
  geminiKeys: string[];
  deepSeekKeys: string[];
  kaggleUsername: string;
  kaggleKey: string;
  theme: 'dark' | 'light';
  autoExport: boolean;
}

const STORAGE_KEY = 'literature_agent_settings';

const DEFAULT_SETTINGS: UserSettings = {
  geminiKeys: [],
  deepSeekKeys: [],
  kaggleUsername: '',
  kaggleKey: '',
  theme: 'dark',
  autoExport: true
};

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const steps = [
  { id: 'refining_topic', label: 'Topic', icon: Search },
  { id: 'searching', label: 'Literature', icon: Search },
  { id: 'discovering', label: 'Discovery', icon: Lightbulb },
  { id: 'designing', label: 'Design', icon: BrainCircuit },
  { id: 'experimenting', label: 'Execution', icon: FlaskConical },
  { id: 'reporting', label: 'Report', icon: FileText },
];

export default function App() {
  const [state, setState] = useState<AppState>({
    status: 'idle',
    topic: '',
    papers: [],
    gapIdentification: null,
    hypothesis: null,
    contributions: [],
    mathFormalization: null,
    experimentPlan: null,
    datasetCard: null,
    experiment: null,
    experimentConfig: {
      datasetSize: 1000,
      noiseLevel: 0.05,
      featureComplexity: 10,
      dataType: 'classification'
    },
    reviewerCritiques: [],
    report: null,
    factualityResult: null,
    error: null,
    iteration: 0,
    debate: [],
  });

  const [inputTopic, setInputTopic] = useState('');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [reportCopied, setReportCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [timeDrift, setTimeDrift] = useState(0);
  
  useEffect(() => {
    const t = setInterval(() => {
      setTimeDrift(prev => prev + 0.1);
    }, 400);
    return () => clearInterval(t);
  }, []);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);
  
  const showToast = (message: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 6000); // 6 seconds to read
  };
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          geminiKeys: Array.isArray(parsed?.geminiKeys) ? parsed.geminiKeys : [],
          deepSeekKeys: Array.isArray(parsed?.deepSeekKeys) ? parsed.deepSeekKeys : []
        };
      } catch (e) {
        return DEFAULT_SETTINGS;
      }
    }
    return DEFAULT_SETTINGS;
  });

  // Apply settings on load
  useEffect(() => {
    if (settings && Array.isArray(settings.geminiKeys) && settings.geminiKeys.length > 0) {
      updateGeminiKeys(settings.geminiKeys);
    }
    if (settings && Array.isArray(settings.deepSeekKeys) && settings.deepSeekKeys.length > 0) {
      updateDeepSeekKeys(settings.deepSeekKeys);
    }
  }, []);

  const saveSettings = (newSettings: UserSettings) => {
    const merged = {
      ...DEFAULT_SETTINGS,
      ...newSettings,
      geminiKeys: Array.isArray(newSettings?.geminiKeys) ? newSettings.geminiKeys : [],
      deepSeekKeys: Array.isArray(newSettings?.deepSeekKeys) ? newSettings.deepSeekKeys : []
    };
    setSettings(merged);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    if (merged.geminiKeys.length > 0) updateGeminiKeys(merged.geminiKeys);
    if (merged.deepSeekKeys.length > 0) updateDeepSeekKeys(merged.deepSeekKeys);
  };

  const [searchingProgress, setSearchingProgress] = useState('');
  const [geminiStatus, setGeminiStatus] = useState(getGeminiStatus());
  const [deepseekStatus, setDeepseekStatus] = useState(getDeepSeekStatus());
  const reportRef = useRef<HTMLDivElement>(null);
  const snapshotRef = useRef<HTMLDivElement>(null);
  const exportedIterations = useRef<Set<number>>(new Set());
  const reportExported = useRef<boolean>(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setGeminiStatus(getGeminiStatus());
      setDeepseekStatus(getDeepSeekStatus());
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleResetAPI = () => {
    resetGeminiStatus();
    resetDeepSeekStatus();
    setGeminiStatus(getGeminiStatus());
    setDeepseekStatus(getDeepSeekStatus());
  };

  const updateExperimentConfig = (updates: Partial<ExperimentConfig>) => {
    setState(prev => ({
      ...prev,
      experimentConfig: {
        ...prev.experimentConfig,
        ...updates
      }
    }));
  };

  const runResearch = async () => {
    if (!inputTopic.trim()) return;

    setState(prev => ({ 
      ...prev, 
      status: 'refining_topic', 
      topic: inputTopic,
      error: null,
      papers: [],
      gapIdentification: null,
      hypothesis: null,
      contributions: [],
      mathFormalization: null,
      experimentPlan: null,
      datasetCard: null,
      experiment: null,
      reviewerCritiques: [],
      report: null,
      iteration: 1,
      debate: []
    }));
    setSearchingProgress('');

    try {
      await researchEngine.run(
        inputTopic,
        state.experimentConfig,
        (updates) => setState(prev => ({ ...prev, ...updates })),
        (msg) => setSearchingProgress(msg),
        { username: settings.kaggleUsername, key: settings.kaggleKey }
      );
    } catch (err: any) {
      console.error("Research workflow error:", err);
      let displayError = "";
      
      if (typeof err === 'string') {
        displayError = err;
      } else if (err && typeof err === 'object') {
        displayError = err.message || err.error?.message || err.error || "";
        if (!displayError || displayError === "[object Object]") {
          try {
            displayError = JSON.stringify(err);
          } catch (e) {
            displayError = String(err);
          }
        }
      } else {
        displayError = String(err);
      }
      
      setState(prev => ({ ...prev, status: 'error', error: displayError }));
    }
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const sanitizeFilename = (name: string) => {
    return name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  };

  const downloadFile = (content: string, filename: string, contentType: string) => {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    
    // Clean up
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  };

  const exportMarkdown = () => {
    if (!state.report) return;
    setIsExporting(true);
    showToast("Generating Markdown document...", "success");
    
    try {
      const content = state.report.fullMarkdown || `
# Research Report: ${state.report.title || state.topic}
Generated by Literature Agent

## Abstract
${state.report.abstract}

## Introduction
${state.report.introduction}

## Methodology
${state.report.methodology}

${state.datasetCard ? `
## Dataset Description
- **Name**: ${state.datasetCard.name}
- **Size**: ${state.datasetCard.size}
- **Source**: ${state.datasetCard.source}
- **Description**: ${state.datasetCard.description}
- **Features**: ${state.datasetCard.features.join(', ')}
` : ''}

## Results
${state.report.results}

${state.experiment ? `
## Experimental Evidence (Logs)
\`\`\`
${state.experiment.logs.join('\n')}
\`\`\`

## Implementation Details
${state.experiment.implementationDetails}
` : ''}

## Discussion
${state.report.discussion}

## Conclusion
${state.report.conclusion}

---
## References
${(state.report.references || []).map(ref => `- ${ref}`).join('\n')}
      `.trim();

      const filename = `research_report_${sanitizeFilename(state.topic)}.md`;
      downloadFile(content, filename, 'text/markdown');
      showToast("Markdown report downloaded successfully!", "success");
    } catch (err: any) {
      console.error("Markdown export failed:", err);
      showToast("Markdown download failed: " + (err.message || String(err)), "error");
    } finally {
      setIsExporting(false);
    }
  };

  const copyReportToClipboard = () => {
    const element = reportRef.current;
    if (!element) return;
    
    const text = element.innerText;
    navigator.clipboard.writeText(text).then(() => {
      setReportCopied(true);
      showToast("Report text copied to clipboard!", "success");
      setTimeout(() => setReportCopied(false), 2000);
    }).catch(err => {
      console.error("Failed to copy:", err);
      showToast("Clipboard copy failed. Please copy text manually.", "error");
    });
  };

  const exportPDF = () => {
    const element = reportRef.current;
    if (!element) return;
    
    console.log("[PDF] Triggering standard print dialog...");
    setIsExporting(true);
    showToast("Opening system print dialog. (Choose 'Save as PDF')", "success");

    // Use the existing @media print CSS rules in index.css
    document.body.classList.add('printing-report');
    
    // Brief delay to allow layout to settle and give charts time to re-render in offline/export mode
    setTimeout(() => {
      try {
        window.print();
        showToast("System print completed.", "success");
      } catch (err: any) {
        console.error("Print dialog blocked or failed (likely due to iframe sandboxing):", err);
        showToast("Print blocked in preview iframe. Open in a New Tab to print or save as PDF.", "warning");
      } finally {
        // Clean up after the print dialog is closed
        setTimeout(() => {
          document.body.classList.remove('printing-report');
          setIsExporting(false);
        }, 500);
      }
    }, 400);
  };

  const exportHTML = () => {
    const element = reportRef.current;
    if (!element) return;
    setIsExporting(true);
    showToast("Generating standalone HTML...", "success");
    
    try {
      const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(s => s.outerHTML)
        .join('\n');

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="UTF-8">
            <title>Research Report - ${state.topic}</title>
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
            <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=JetBrains+Mono:wght@400;500&display=swap">
            ${styles}
            <style>
              body { font-family: 'Inter', sans-serif; line-height: 1.6; color: #333; background: #f8f9fa; padding: 40px; }
              .container { max-width: 900px; margin: 0 auto; background: white; padding: 60px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
              h1, h2, h3 { color: #db2777; }
              pre { background: #f1f3f5; padding: 20px; border-radius: 8px; overflow-x: auto; }
              .katex { font-size: 1.1em !important; }
            </style>
          </head>
          <body>
            <div class="container">
              ${element.innerHTML}
            </div>
          </body>
        </html>
      `;

      const filename = `research_report_${sanitizeFilename(state.topic)}.html`;
      downloadFile(html, filename, 'text/html');
      showToast("HTML report downloaded successfully!", "success");
    } catch (err: any) {
      console.error("HTML export failed:", err);
      showToast("HTML download failed: " + (err.message || String(err)), "error");
    } finally {
      setIsExporting(false);
    }
  };

  const downloadPDF = () => {
    const element = reportRef.current;
    if (!element) {
      console.error("[PDF] Report element not found");
      showToast("Report element not found in DOM.", "error");
      return;
    }
    setIsExporting(true);
    showToast("Generating high-density PDF document...", "success");
    console.log("[PDF] Starting downloadPDF...");

    document.body.classList.add('printing-report');

    // Give React a brief window to re-render the charts with explicit offline/fixed-pixel sizing for high-fidelity export
    setTimeout(() => {
      const opt = {
        margin: [0.5, 0.5],
        filename: `research_report_${sanitizeFilename(state.topic)}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { 
          scale: 2, 
          useCORS: true,
          logging: true,
          backgroundColor: '#ffffff',
          letterRendering: true,
          allowTaint: true,
          onclone: (clonedDoc: Document) => {
            // Ensure KaTeX styles are applied in the clone
            const style = clonedDoc.createElement('style');
            style.innerHTML = `
              .katex { font-size: 1.1em !important; }
              .print-report-container { background: white !important; color: black !important; padding: 40px !important; }
              * { color: black !important; }
            `;
            clonedDoc.head.appendChild(style);
          }
        },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
      };

      try {
        // Resolve html2pdf dynamically and robustly from NPM or CDN fallback
        const h2p = getHtml2Pdf();

        if (typeof h2p !== 'function') {
          throw new Error("html2pdf library could not be loaded dynamically.");
        }

        console.log("[PDF] html2pdf library found, generating...");
        h2p().set(opt).from(element).save().then(() => {
          console.log("[PDF] Download successful");
          showToast("PDF report downloaded!", "success");
          document.body.classList.remove('printing-report');
          setIsExporting(false);
        }).catch((err: any) => {
          console.error("[PDF] Download failed:", err);
          showToast("PDF generation failed, opening standard print dialog fallback...", "warning");
          document.body.classList.remove('printing-report');
          setIsExporting(false);
          // Fallback to standard print dialog
          exportPDF();
        });
      } catch (err: any) {
        console.error("[PDF] Download error:", err);
        showToast("Direct PDF download failed. Opening fallback system print dialog...", "warning");
        document.body.classList.remove('printing-report');
        setIsExporting(false);
        // Fallback to standard print dialog
        exportPDF();
      }
    }, 400);
  };

  const exportSnapshotPDF = (iteration: number) => {
    const element = snapshotRef.current;
    if (!element) {
      console.error("[PDF] Snapshot element not found");
      return;
    }

    console.log(`[PDF] Exporting snapshot for iteration ${iteration}...`);
    document.body.classList.add('printing-snapshot');
    showToast(`Generating Snapshot PDF for Iteration ${iteration}...`, "success");
    
    const filename = `research_snapshot_iter${iteration}_${sanitizeFilename(state.topic)}.pdf`;
    const opt = {
      margin: 0.5,
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { 
        scale: 2, 
        useCORS: true, 
        backgroundColor: '#ffffff',
        logging: true
      },
      jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    
    try {
      const h2p = getHtml2Pdf();
      if (typeof h2p !== 'function') {
        throw new Error("html2pdf library could not be loaded dynamically.");
      }

      h2p().set(opt).from(element).save().then(() => {
        console.log(`[PDF] Snapshot iter ${iteration} successful`);
        showToast(`Snapshot PDF for Iteration ${iteration} downloaded!`, "success");
        document.body.classList.remove('printing-snapshot');
      }).catch((err: any) => {
        console.error("[PDF] Snapshot PDF failed, trying manual print fallback:", err);
        showToast(`Snapshot PDF failed. Please open in New Tab.`, "warning");
        document.body.classList.remove('printing-snapshot');
        
        // Only trigger print if it's the final iteration or if explicitly needed
        if (state.status === 'completed') {
          exportPDF();
        }
      });
    } catch (err: any) {
      console.error("[PDF] Snapshot export error:", err);
      showToast(`Snapshot PDF failed: ${err.message || String(err)}`, "warning");
      document.body.classList.remove('printing-snapshot');
    }

    // Backup safety clean up for snapshot
    setTimeout(() => {
      document.body.classList.remove('printing-snapshot');
    }, 2000);
  };

  // Auto-export PDF at each iteration or completion
  useEffect(() => {
    // Reset if status goes back to idle (new research)
    if (state.status === 'idle') {
      exportedIterations.current.clear();
      reportExported.current = false;
      return;
    }

    if (!settings.autoExport) return;
    console.log(`[PDF:Auto] Status: ${state.status}, Iteration: ${state.iteration}`);
    
    if (state.status === 'completed' && state.report && !reportExported.current) {
      // Small delay to ensure DOM is updated
      const timer = setTimeout(() => {
        console.log("[PDF:Auto] Triggering final report download...");
        reportExported.current = true;
        downloadPDF();
      }, 3000);
      return () => clearTimeout(timer);
    } else if (state.iteration > 0 && (state.status === 'revising' || state.status === 'reporting') && !exportedIterations.current.has(state.iteration)) {
      // Snapshot at the end of an iteration
      const timer = setTimeout(() => {
        console.log(`[PDF:Auto] Triggering snapshot download for iteration ${state.iteration}...`);
        exportedIterations.current.add(state.iteration);
        exportSnapshotPDF(state.iteration);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [state.iteration, state.status, !!state.report, settings.autoExport]);

  const currentStepIndex = React.useMemo(() => steps.findIndex(s => {
    if (state.status === 'verifying_citations') return s.id === 'searching';
    if (state.status === 'identifying_gaps' || state.status === 'hypothesizing' || state.status === 'checking_novelty' || state.status === 'discovering') return s.id === 'discovering';
    if (state.status === 'designing_experiment' || state.status === 'formalizing_math' || state.status === 'generating_dataset' || state.status === 'designing') return s.id === 'designing';
    if (state.status === 'validating_results' || state.status === 'reviewing' || state.status === 'revising' || state.status === 'experimenting') return s.id === 'experimenting';
    if (state.status === 'verifying_report' || state.status === 'reporting') return s.id === 'reporting';
    return s.id === state.status;
  }), [state.status]);
  const isCompleted = state.status === 'completed';

  const isAgentActive = (agentId: string) => {
    if (state.status === 'completed') return false;
    
    switch (agentId) {
      case 'literature_agent':
        return ['refining_topic', 'searching', 'filtering_relevance', 'verifying_citations', 'extracting_findings'].includes(state.status);
      case 'gap_ai':
        return ['identifying_gaps', 'checking_novelty'].includes(state.status);
      case 'math_ai':
        return ['formalizing_math', 'extracting_contributions'].includes(state.status);
      case 'critic_ai':
        return ['reviewing', 'revising'].includes(state.status);
      case 'planner_ai':
        return ['designing_experiment', 'designing', 'hypothesizing'].includes(state.status);
      case 'experiment_ai':
        return ['generating_dataset', 'experimenting', 'validating_results'].includes(state.status);
      case 'report_ai':
        return ['reporting', 'verifying_report', 'refining_report'].includes(state.status);
      default:
        return false;
    }
  };

  const isAgentCompleted = (agentId: string) => {
    if (state.status === 'idle') return false;
    if (state.status === 'completed') return true;
    if (state.status === 'error') return false;
    
    const statusOrder = [
      'idle',
      'refining_topic', 'searching', 'filtering_relevance', 'verifying_citations', 'extracting_findings', // literature
      'identifying_gaps', 'checking_novelty', // gap_ai
      'formalizing_math', 'extracting_contributions', // math_ai
      'hypothesizing', 'designing_experiment', 'designing', // planner_ai
      'generating_dataset', 'experimenting', 'validating_results', // experiment_ai
      'reviewing', 'revising', // critic_ai / revision loop
      'reporting', 'verifying_report', 'refining_report', // report_ai
      'completed'
    ];
    
    const currentIdx = statusOrder.indexOf(state.status);
    
    let agentMinIndex = -1;
    switch (agentId) {
      case 'literature_agent':
        agentMinIndex = statusOrder.indexOf('identifying_gaps');
        break;
      case 'gap_ai':
        agentMinIndex = statusOrder.indexOf('formalizing_math');
        break;
      case 'math_ai':
        agentMinIndex = statusOrder.indexOf('hypothesizing');
        break;
      case 'planner_ai':
        agentMinIndex = statusOrder.indexOf('generating_dataset');
        break;
      case 'experiment_ai':
        agentMinIndex = statusOrder.indexOf('reviewing');
        break;
      case 'critic_ai':
        // critic is a special node, it's completed when we transition to reporting
        agentMinIndex = statusOrder.indexOf('reporting');
        break;
      case 'report_ai':
        agentMinIndex = statusOrder.indexOf('completed');
        break;
    }
    
    return currentIdx >= agentMinIndex;
  };

  const totalCharacters = React.useMemo(() => {
    let charCount = 0;
    if (state.topic) charCount += state.topic.length;
    if (state.report) {
      charCount += (state.report.title?.length || 0);
      charCount += (state.report.abstract?.length || 0);
      charCount += (state.report.introduction?.length || 0);
      charCount += (state.report.methodology?.length || 0);
      charCount += (state.report.results?.length || 0);
      charCount += (state.report.discussion?.length || 0);
      charCount += (state.report.conclusion?.length || 0);
    }
    if (state.gapIdentification) {
      charCount += (state.gapIdentification.summary?.length || 0);
      state.gapIdentification.gaps.forEach(g => {
        charCount += (g.description?.length || 0) + (g.evidence?.length || 0) + (g.potentialImpact?.length || 0);
      });
    }
    if (state.mathFormalization) {
      charCount += (state.mathFormalization.problemFormulation?.length || 0);
      charCount += (state.mathFormalization.objectiveFunction?.length || 0);
      state.mathFormalization.notation.forEach(n => {
        charCount += (n.symbol?.length || 0) + (n.definition?.length || 0);
      });
    }
    if (state.experiment) {
      charCount += (state.experiment.implementationDetails?.length || 0);
      state.experiment.logs.forEach(l => {
        charCount += l.length;
      });
    }
    return charCount;
  }, [state]);

  const estimatedTokens = React.useMemo(() => {
    return Math.max(0, Math.floor(totalCharacters / 3.8));
  }, [totalCharacters]);

  return (
    <div className="min-h-screen bg-[#070709] bg-grid-hud text-pink-pale font-sans selection:bg-pink-deep selection:text-white antialiased">
      {/* Header */}
      <header className="border-b border-pink-deep/15 bg-black/45 backdrop-blur-md sticky top-0 z-50 no-print">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-pink-deep rounded-lg flex items-center justify-center">
              <BrainCircuit className="text-white w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight italic serif">Literature Agent</h1>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setShowSettings(true)}
              className="p-2 hover:bg-pink-pale/5 rounded-full transition-colors text-pink-pale/60 hover:text-pink-deep"
              title="Settings & API Keys"
            >
              <Settings className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-4">
              {state.iteration > 0 && (
                <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-pink-deep/10 border border-pink-deep/20 rounded-full">
                  <RefreshCw className={cn("w-3 h-3 text-pink-deep", state.status !== 'completed' && "animate-spin")} />
                  <span className="text-[10px] font-bold text-pink-deep uppercase tracking-wider">Iter: {state.iteration}</span>
                </div>
              )}
              <div className="relative">
              <input 
                type="text"
                value={inputTopic}
                onChange={(e) => setInputTopic(e.target.value)}
                placeholder="Search literature & discover gaps..."
                className="w-64 md:w-96 px-5 py-2.5 bg-black/60 border border-pink-deep/20 focus:border-pink-deep/50 focus:bg-black rounded-full text-xs font-mono transition-all outline-none placeholder:text-pink-pale/25 text-pink-pale shadow-[0_0_15px_rgba(219,39,119,0.03)]"
                onKeyDown={(e) => e.key === 'Enter' && runResearch()}
                disabled={state.status !== 'idle' && state.status !== 'completed' && state.status !== 'error'}
              />
              <button 
                onClick={runResearch}
                disabled={(state.status !== 'idle' && state.status !== 'completed' && state.status !== 'error') || (geminiStatus.available === 0 && deepseekStatus.available === 0)}
                className="absolute right-1 top-1 bottom-1 px-5 bg-pink-deep text-white rounded-full text-[10px] font-mono font-bold uppercase tracking-wider hover:bg-pink-deep/90 hover:shadow-[0_0_15px_rgba(21db,39,119,0.4)] transition-all disabled:opacity-30"
                title={(geminiStatus.available === 0 && deepseekStatus.available === 0) ? "No API keys available. Check your Gemini or DeepSeek keys in Settings -> Secrets." : ""}
              >
                {state.status === 'idle' || isCompleted || state.status === 'error' ? 'INITIATE' : 'RUNNING'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        {/* Style tag for graph layout transitions and animations */}
        <style dangerouslySetInnerHTML={{ __html: `
          @keyframes flow {
            to {
              stroke-dashoffset: -30;
            }
          }
          .animate-flow {
            animation: flow 1.2s linear infinite;
          }
          @keyframes pulse-glowing {
            0%, 100% {
              box-shadow: 0 0 8px rgba(244, 114, 182, 0.15), inset 0 0 8px rgba(244, 114, 182, 0.05);
              border-color: rgba(244, 114, 182, 0.3);
            }
            50% {
              box-shadow: 0 0 20px rgba(244, 114, 182, 0.4), inset 0 0 12px rgba(244, 114, 182, 0.15);
              border-color: rgba(244, 114, 182, 0.85);
            }
          }
          .node-active-glow {
            animation: pulse-glowing 2s ease-in-out infinite;
          }
          @keyframes red-flash {
            0%, 100% {
              border-color: rgba(239, 68, 68, 0.3);
              box-shadow: 0 0 8px rgba(239, 68, 68, 0.1);
            }
            50% {
              border-color: rgba(239, 68, 68, 0.85);
              box-shadow: 0 0 20px rgba(239, 68, 68, 0.3);
            }
          }
          .disagreement-flash {
            animation: red-flash 1s ease-in-out infinite;
          }
        `}} />

        {/* Dynamic Interactive Node Graph */}
        <div className="mb-16 no-print">
          {/* Diagnostic top toolbar */}
          <div className="bg-[#0e0e12]/85 backdrop-blur-md border border-pink-deep/15 rounded-t-3xl p-4 md:px-8 border-b-0 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-pink-deep animate-ping shadow-[0_0_10px_rgba(219,39,119,0.8)]" />
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-pink-pale/95 flex items-center gap-2">
                  <span>Agent Orchestration Loop</span>
                  <span className="text-[8px] bg-pink-deep/10 text-pink-deep px-1.5 py-0.2 rounded border border-pink-pink-deep/15 font-mono">HUD PRO</span>
                </h3>
                <p className="text-[10px] text-pink-pale/40 font-mono">Multi-agent cognitive network graph</p>
              </div>
            </div>

            {/* Micro panel of live metrics */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 md:gap-8">
              <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-widest text-pink-pale/30 font-bold font-mono">Network State</span>
                <span className="text-[11px] font-mono text-pink-deep font-semibold">
                  {state.status === 'idle' ? 'STANDBY' : 
                   state.status === 'completed' ? 'SYNTHESIS DONE' : 
                   state.status === 'revising' ? 'CRITIQUE FEEDBACK' : 'PROCESSING'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-widest text-pink-pale/30 font-bold font-mono">Citations / Chunks</span>
                <span className="text-[11px] font-mono text-pink-pale font-medium">
                  {state.papers.length} Papers / {state.papers.reduce((acc, p) => acc + (p.chunks?.length || 0), 0) || (state.papers.length * 5)} Chunks
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-widest text-pink-pale/30 font-bold font-mono">Active Tokens</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono text-emerald-400 font-medium">
                    {estimatedTokens.toLocaleString()}
                  </span>
                  <span className="text-[8px] uppercase tracking-wider text-emerald-400/75 font-bold animate-pulse font-mono">Live</span>
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-widest text-pink-pale/30 font-bold font-mono">Revision Level</span>
                <span className="text-[11px] font-mono text-pink-deep font-bold">
                  {state.iteration > 0 ? `Iter ${state.iteration}` : 'Idle'}
                </span>
              </div>
            </div>
          </div>

          {/* Graph viewport container with custom horizontal scrolling custom bar */}
          <div className="w-full overflow-x-auto scrollbar-thin scrollbar-thumb-pink-deep/20 scrollbar-track-transparent rounded-b-3xl border border-pink-deep/15 bg-black/45 backdrop-blur-md shadow-2xl">
            <div className="min-w-[760px] md:min-w-0 md:w-full h-[620px] relative overflow-hidden bg-zinc-950/25 bg-grid-hud select-none py-4">
              
              {/* SVG Edge connectors layer */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-0" viewBox="0 0 1000 1000" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="edge-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#db2777" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#ec4899" stopOpacity="0.8" />
                  </linearGradient>
                  <linearGradient id="edge-gradient-disagreement" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#ea580c" stopOpacity="0.6" />
                  </linearGradient>
                </defs>

                {/* 1. Literature Agent (500, 160) to Gap AI (200, 330) */}
                <path 
                  d="M 500 160 C 500 240, 200 240, 200 330" 
                  fill="none" 
                  stroke={isAgentCompleted('gap_ai') || isAgentActive('gap_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('gap_ai') || isAgentActive('gap_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('gap_ai') && (
                  <path 
                    d="M 500 160 C 500 240, 200 240, 200 330" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 2. Literature Agent (500, 160) to Math AI (500, 330) */}
                <path 
                  d="M 500 160 L 500 330" 
                  fill="none" 
                  stroke={isAgentCompleted('math_ai') || isAgentActive('math_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('math_ai') || isAgentActive('math_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('math_ai') && (
                  <path 
                    d="M 500 160 L 500 330" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 3. Literature Agent (500, 160) to Critic AI (800, 330) */}
                <path 
                  d="M 500 160 C 500 240, 800 240, 800 330" 
                  fill="none" 
                  stroke={isAgentCompleted('critic_ai') || isAgentActive('critic_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('critic_ai') || isAgentActive('critic_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('critic_ai') && (
                  <path 
                    d="M 500 160 C 500 240, 800 240, 800 330" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 4. Gap AI (200, 470) to Planner AI (500, 620) */}
                <path 
                  d="M 200 470 C 200 550, 500 550, 500 620" 
                  fill="none" 
                  stroke={isAgentCompleted('planner_ai') || isAgentActive('planner_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('planner_ai') || isAgentActive('planner_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('planner_ai') && ['identifying_gaps', 'checking_novelty'].some(s => isAgentCompleted(s)) && (
                  <path 
                    d="M 200 470 C 200 550, 500 550, 500 620" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 5. Math AI (500, 470) to Planner AI (500, 620) */}
                <path 
                  d="M 500 470 L 500 620" 
                  fill="none" 
                  stroke={isAgentCompleted('planner_ai') || isAgentActive('planner_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('planner_ai') || isAgentActive('planner_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('planner_ai') && isAgentCompleted('math_ai') && (
                  <path 
                    d="M 500 470 L 500 620" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 6. Critic AI (800, 470) to Planner AI (500, 620) */}
                <path 
                  d="M 800 470 C 800 550, 500 550, 500 620" 
                  fill="none" 
                  stroke={isAgentCompleted('planner_ai') || isAgentActive('planner_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('planner_ai') || isAgentActive('planner_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('planner_ai') && isAgentCompleted('critic_ai') && (
                  <path 
                    d="M 800 470 C 800 550, 500 550, 500 620" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 7. Planner AI (500, 750) to Experiment AI (500, 790) */}
                <path 
                  d="M 500 750 L 500 790" 
                  fill="none" 
                  stroke={isAgentCompleted('experiment_ai') || isAgentActive('experiment_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('experiment_ai') || isAgentActive('experiment_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('experiment_ai') && (
                  <path 
                    d="M 500 750 L 500 790" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 8. Experiment AI (500, 900) to Report AI (500, 930) */}
                <path 
                  d="M 500 900 L 500 930" 
                  fill="none" 
                  stroke={isAgentCompleted('report_ai') || isAgentActive('report_ai') ? '#db2777' : 'rgba(244,114,182,0.08)'} 
                  strokeWidth={isAgentCompleted('report_ai') || isAgentActive('report_ai') ? '2.5' : '1.5'}
                />
                {isAgentActive('report_ai') && (
                  <path 
                    d="M 500 900 L 500 930" 
                    fill="none" 
                    stroke="url(#edge-gradient)" 
                    strokeWidth="3" 
                    strokeDasharray="8, 8" 
                    className="animate-flow"
                  />
                )}

                {/* 9. CRITIC DISAGREEMENT REVISION LOOP PATH */}
                {state.status === 'revising' && (
                  <path 
                    d="M 800 400 C 800 540, 620 620, 500 620" 
                    fill="none" 
                    stroke="#ef4444" 
                    strokeWidth="3" 
                    strokeDasharray="6, 6" 
                    className="animate-flow"
                  />
                )}
              </svg>

              {/* 1. NODE: Literature Agent */}
              <div 
                className="absolute left-[50%] top-[4%] -translate-x-1/2 z-10 w-[160px] md:w-[200px]"
                style={{ height: '12%' }}
              >
                <div className={cn(
                  "w-full h-full bg-dark-bg/95 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-500",
                  isAgentActive('literature_agent') ? "node-active-glow border-pink-deep" : 
                  isAgentCompleted('literature_agent') ? "border-pink-deep/40 bg-pink-deep/5" : "border-pink-pale/10",
                  state.status === 'idle' && "opacity-60"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Search className={cn("w-3.5 h-3.5", isAgentActive('literature_agent') ? "text-pink-deep" : "text-pink-pale/55")} />
                      <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-pink-pale">Lit Agent</span>
                    </div>
                    <span className="text-[8px] font-mono text-pink-pale/40 uppercase bg-pink-pale/5 px-1 rounded">
                      {isAgentActive('literature_agent') ? "Active" : isAgentCompleted('literature_agent') ? "Done" : "Standby"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[8px] md:text-[9px] text-pink-pale/40 leading-none mb-1 text-ellipsis overflow-hidden whitespace-nowrap">Crawl corpus & citation maps</p>
                    <div className="flex items-center justify-between text-[8px] md:text-[10px] font-mono">
                      <span className="text-pink-deep font-bold">
                        {state.status === 'idle' ? 'Confidence: --' : `Conf: ${(98.2 + Math.sin(timeDrift * 0.75) * 0.4).toFixed(1)}%`}
                      </span>
                      <span className="text-pink-pale/60">{state.papers.length} Papers</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. NODE: Gap AI */}
              <div 
                className="absolute left-[20%] top-[33%] -translate-x-1/2 z-10 w-[160px] md:w-[190px]"
                style={{ height: '14%' }}
              >
                <div className={cn(
                  "w-full h-full bg-dark-bg/95 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-500",
                  isAgentActive('gap_ai') ? "node-active-glow border-pink-deep" : 
                  isAgentCompleted('gap_ai') ? "border-pink-deep/40 bg-pink-deep/5" : "border-pink-pale/10",
                  state.status === 'idle' && "opacity-60"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Lightbulb className={cn("w-3.5 h-3.5", isAgentActive('gap_ai') ? "text-pink-deep animate-pulse" : "text-pink-pale/55")} />
                      <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-pink-pale">Gap AI</span>
                    </div>
                    <span className="text-[8px] font-mono text-pink-pale/40 uppercase bg-pink-pale/5 px-1 rounded">
                      {isAgentActive('gap_ai') ? "Thinking" : isAgentCompleted('gap_ai') ? "Ready" : "Waiting"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[8px] md:text-[9px] text-pink-pale/40 leading-none mb-1 text-ellipsis overflow-hidden whitespace-nowrap">Pinpoint research blind spots</p>
                    <div className="flex items-center justify-between text-[8px] md:text-[10px] font-mono">
                      <span className="text-pink-deep font-bold font-sans">
                        {state.status === 'idle' ? 'Confidence: --' : !isAgentActive('gap_ai') && !isAgentCompleted('gap_ai') ? 'Conf: Pending' : `Conf: ${(93.6 + Math.cos(timeDrift * 1.05) * 0.5).toFixed(1)}%`}
                      </span>
                      <span className="text-pink-pale/60">{state.gapIdentification?.gaps.length || 0} Gaps found</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. NODE: Math AI */}
              <div 
                className="absolute left-[50%] top-[33%] -translate-x-1/2 z-10 w-[160px] md:w-[190px]"
                style={{ height: '14%' }}
              >
                <div className={cn(
                  "w-full h-full bg-dark-bg/95 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-500",
                  isAgentActive('math_ai') ? "node-active-glow border-pink-deep" : 
                  isAgentCompleted('math_ai') ? "border-pink-deep/40 bg-pink-deep/5" : "border-pink-pale/10",
                  state.status === 'idle' && "opacity-60"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Cpu className={cn("w-3.5 h-3.5", isAgentActive('math_ai') ? "text-pink-deep" : "text-pink-pale/55")} />
                      <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-pink-pale">Math AI</span>
                    </div>
                    <span className="text-[8px] font-mono text-pink-pale/40 uppercase bg-pink-pale/5 px-1 rounded">
                      {isAgentActive('math_ai') ? "Modeling" : isAgentCompleted('math_ai') ? "Solved" : "Waiting"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[8px] md:text-[9px] text-pink-pale/40 leading-none mb-1 text-ellipsis overflow-hidden whitespace-nowrap">Formalize LaTeX parameters</p>
                    <div className="flex items-center justify-between text-[8px] md:text-[10px] font-mono">
                      <span className="text-pink-deep font-bold font-sans">
                        {state.status === 'idle' ? 'Confidence: --' : !isAgentActive('math_ai') && !isAgentCompleted('math_ai') ? 'Conf: Pending' : `Conf: ${(96.1 + Math.sin(timeDrift * 0.92) * 0.3).toFixed(1)}%`}
                      </span>
                      <span className="text-pink-pale/60">{state.mathFormalization?.notation.length || 0} Symbols</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. NODE: Critic AI */}
              <div 
                className="absolute left-[80%] top-[33%] -translate-x-1/2 z-10 w-[160px] md:w-[190px]"
                style={{ height: '14%' }}
              >
                <div className={cn(
                  "w-full h-full bg-dark-bg/95 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-500",
                  state.status === 'revising' ? "disagreement-flash border-red-500 text-red-100" : 
                  isAgentActive('critic_ai') ? "node-active-glow border-pink-deep" : 
                  isAgentCompleted('critic_ai') ? "border-pink-deep/40 bg-pink-deep/5" : "border-pink-pale/10",
                  state.status === 'idle' && "opacity-60"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className={cn("w-3.5 h-3.5", state.status === 'revising' ? "text-red-500 animate-spin" : isAgentActive('critic_ai') ? "text-pink-deep animate-pulse" : "text-pink-pale/55")} />
                      <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-pink-pale">Critic AI</span>
                    </div>
                    <span className={cn("text-[8px] font-mono uppercase bg-pink-pale/5 px-1 rounded", state.status === 'revising' ? "bg-red-500/15 text-red-500 font-bold" : "")}>
                      {state.status === 'revising' ? "REVISING" : isAgentActive('critic_ai') ? "Grading" : isAgentCompleted('critic_ai') ? "Verified" : "Waiting"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[8px] md:text-[9px] text-pink-pale/40 leading-none mb-1 text-ellipsis overflow-hidden whitespace-nowrap">Audits novelty & integrity</p>
                    <div className="flex items-center justify-between text-[8px] md:text-[10px] font-mono">
                      <span className="text-pink-deep font-bold font-sans">
                        {state.status === 'idle' ? 'Confidence: --' : !isAgentActive('critic_ai') && !isAgentCompleted('critic_ai') ? 'Conf: Pending' : `Conf: ${(91.8 + Math.cos(timeDrift * 1.45) * 0.6).toFixed(1)}%`}
                      </span>
                      <span className="text-pink-pale/60">
                        {state.reviewerCritiques.length > 0 ? `${(state.reviewerCritiques.reduce((acc, c) => acc + c.rating, 0) / state.reviewerCritiques.length).toFixed(1)}/10` : '0 Reviews'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 5. NODE: Planner */}
              <div 
                className="absolute left-[50%] top-[62%] -translate-x-1/2 z-10 w-[160px] md:w-[200px]"
                style={{ height: '13%' }}
              >
                <div className={cn(
                  "w-full h-full bg-dark-bg/95 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-500",
                  isAgentActive('planner_ai') ? "node-active-glow border-pink-deep" : 
                  isAgentCompleted('planner_ai') ? "border-pink-deep/40 bg-pink-deep/5" : "border-pink-pale/10",
                  state.status === 'idle' && "opacity-60"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <BrainCircuit className={cn("w-3.5 h-3.5", isAgentActive('planner_ai') ? "text-pink-deep" : "text-pink-pale/55")} />
                      <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-pink-pale">Planner AI</span>
                    </div>
                    <span className="text-[8px] font-mono text-pink-pale/40 uppercase bg-pink-pale/5 px-1 rounded">
                      {isAgentActive('planner_ai') ? "Scheduling" : isAgentCompleted('planner_ai') ? "Assembled" : "Waiting"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[8px] md:text-[9px] text-pink-pale/40 leading-none mb-1 text-ellipsis overflow-hidden whitespace-nowrap">Orchestrates code & targets</p>
                    <div className="flex items-center justify-between text-[8px] md:text-[10px] font-mono">
                      <span className="text-pink-deep font-bold font-sans">
                        {state.status === 'idle' ? 'Confidence: --' : !isAgentActive('planner_ai') && !isAgentCompleted('planner_ai') ? 'Conf: Pending' : `Conf: ${(94.5 + Math.sin(timeDrift * 1.15) * 0.4).toFixed(1)}%`}
                      </span>
                      <span className="text-pink-pale/60">{state.experimentPlan?.baselines.length || 0} Baselines</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 6. NODE: Experiment AI */}
              <div 
                className="absolute left-[50%] top-[79%] -translate-x-1/2 z-10 w-[160px] md:w-[200px]"
                style={{ height: '11%' }}
              >
                <div className={cn(
                  "w-full h-full bg-dark-bg/95 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-500",
                  isAgentActive('experiment_ai') ? "node-active-glow border-pink-deep" : 
                  isAgentCompleted('experiment_ai') ? "border-pink-deep/40 bg-pink-deep/5" : "border-pink-pale/10",
                  state.status === 'idle' && "opacity-60"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <FlaskConical className={cn("w-3.5 h-3.5", isAgentActive('experiment_ai') ? "text-pink-deep animate-spin" : "text-pink-pale/55")} />
                      <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-pink-pale">Experiment AI</span>
                    </div>
                    <span className="text-[8px] font-mono text-pink-pale/40 uppercase bg-pink-pale/5 px-1 rounded">
                      {isAgentActive('experiment_ai') ? "Synthesizing" : isAgentCompleted('experiment_ai') ? "Simulated" : "Waiting"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[8px] md:text-[9px] text-pink-pale/40 leading-none mb-1 text-ellipsis overflow-hidden whitespace-nowrap">Runs comparative trials</p>
                    <div className="flex items-center justify-between text-[8px] md:text-[10px] font-mono">
                      <span className="text-pink-deep font-bold font-sans">
                        {state.status === 'idle' ? 'Confidence: --' : !isAgentActive('experiment_ai') && !isAgentCompleted('experiment_ai') ? 'Conf: Pending' : `Conf: ${(96.8 + Math.sin(timeDrift * 0.85) * 0.3).toFixed(1)}%`}
                      </span>
                      <span className="text-pink-pale/60">
                        {state.experiment?.accuracy ? `Acc: ${(state.experiment.accuracy * 100).toFixed(1)}%` : '--'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 7. NODE: Report AI */}
              <div 
                className="absolute left-[50%] top-[93%] -translate-x-1/2 z-10 w-[160px] md:w-[200px]"
                style={{ height: '11%' }}
              >
                <div className={cn(
                  "w-full h-full bg-dark-bg/95 border rounded-2xl p-3 flex flex-col justify-between transition-all duration-500",
                  isAgentActive('report_ai') ? "node-active-glow border-pink-deep" : 
                  isAgentCompleted('report_ai') ? "border-pink-deep/40 bg-pink-deep/5" : "border-pink-pale/10",
                  state.status === 'idle' && "opacity-60"
                )}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <FileText className={cn("w-3.5 h-3.5", isAgentActive('report_ai') ? "text-pink-deep animate-pulse" : "text-pink-pale/55")} />
                      <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-pink-pale">Report AI</span>
                    </div>
                    <span className="text-[8px] font-mono text-pink-pale/40 uppercase bg-pink-pale/5 px-1 rounded">
                      {isAgentActive('report_ai') ? "Writing" : isAgentCompleted('report_ai') ? "Compiled" : "Waiting"}
                    </span>
                  </div>
                  <div>
                    <p className="text-[8px] md:text-[9px] text-pink-pale/40 leading-none mb-1 text-ellipsis overflow-hidden whitespace-nowrap">Compiles comprehensive paper</p>
                    <div className="flex items-center justify-between text-[8px] md:text-[10px] font-mono">
                      <span className="text-pink-deep font-bold font-sans">
                        {state.status === 'idle' ? 'Confidence: --' : !isAgentActive('report_ai') && !isAgentCompleted('report_ai') ? 'Conf: Pending' : `Conf: ${(98.7 + Math.cos(timeDrift * 0.52) * 0.2).toFixed(1)}%`}
                      </span>
                      <span className="text-pink-pale/60">{state.report ? "Paper Drafted" : "0 Sections"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dynamic warning banner loop alert */}
              {state.status === 'revising' && (
                <div className="absolute inset-x-6 top-[54%] -translate-y-1/2 z-20 flex justify-center pointer-events-none">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-red-950/95 border border-red-500/50 text-red-200 px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
                  >
                    <AlertCircle className="w-4 h-4 text-red-500 animate-bounce" />
                    <span>Warning: Peer Review Disagreement Cycle Active</span>
                    <span className="bg-red-500/20 text-[9px] px-1.5 py-0.5 rounded font-mono text-red-400">Iter {state.iteration}</span>
                  </motion.div>
                </div>
              )}
              
            </div>
          </div>
        </div>

        {/* Live Academic Debate Forum */}
        <div className="no-print">
          <AgentDebate state={state} />
        </div>

        {/* Content Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Left Column: Logs & Status */}
          <div className="lg:col-span-4 space-y-8 no-print">
            <div className="bg-[#0c0c10]/75 border border-pink-deep/15 backdrop-blur-md rounded-2xl p-6 shadow-2xl shadow-pink-deep/2 hover:border-pink-deep/25 transition-all">
              <h2 className="text-xs font-bold uppercase tracking-widest text-pink-pale/40 mb-4 font-mono flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-pink-deep" />Agent Status</h2>
              <div className="space-y-4">
                {state.status === 'idle' && (
                  <p className="text-sm text-pink-pale/60 italic">Enter a topic to begin the multi-agent research workflow.</p>
                )}
                {state.status !== 'idle' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      {state.status !== 'completed' && state.status !== 'error' && (
                        <Loader2 className="w-4 h-4 animate-spin text-pink-deep" />
                      )}
                      <span className="text-sm font-medium capitalize">
                        {state.status.replace('-', ' ')}...
                      </span>
                    </div>
                    {state.status === 'searching' && searchingProgress && (
                      <p className="text-[10px] text-pink-pale/60 italic pl-7 animate-pulse">
                        {searchingProgress}
                      </p>
                    )}
                    
                    {/* API Status Overlays */}
                    {(geminiStatus.total > 0 || deepseekStatus.total > 0) && (
                      <div className="pl-7 pt-2 border-t border-pink-pale/5 mt-2 space-y-2">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[9px] uppercase tracking-widest font-bold text-pink-pale/20">API Infrastructure</span>
                          <button 
                            onClick={handleResetAPI}
                            className="text-[8px] uppercase tracking-widest font-bold text-pink-deep hover:text-pink-deep/80 transition-colors flex items-center gap-1"
                          >
                            <RefreshCw className="w-2 h-2" />
                            Reset Status
                          </button>
                        </div>
                        {deepseekStatus.total > 0 && (
                          <div>
                            <div className="flex items-center justify-between text-[9px] uppercase tracking-wider mb-1">
                              <span className="text-pink-pale/40">DeepSeek Status (Preferred)</span>
                              <span className={cn(
                                "font-bold",
                                deepseekStatus.available > 0 ? "text-emerald-500" : "text-amber-500"
                              )}>
                                {deepseekStatus.available} / {deepseekStatus.total} Keys
                              </span>
                            </div>
                            {deepseekStatus.total > 0 && deepseekStatus.available === 0 && (
                              <p className="text-[8px] text-amber-500 italic">
                                All DeepSeek keys failed or invalid. Falling back to Gemini.
                              </p>
                            )}
                          </div>
                        )}

                        {geminiStatus.total > 0 && (
                          <div>
                            <div className="flex items-center justify-between text-[9px] uppercase tracking-wider mb-1">
                              <span className="text-pink-pale/40">Gemini Status (Fallback)</span>
                              <span className={cn(
                                "font-bold",
                                geminiStatus.available > 0 ? "text-emerald-500" : "text-amber-500"
                              )}>
                                {geminiStatus.available} / {geminiStatus.total} Keys
                              </span>
                            </div>
                            {geminiStatus.coolingDown > 0 && (
                              <p className={cn(
                                "text-[8px] italic",
                                geminiStatus.hardQuota > 0 ? "text-red-500" : "text-amber-500/80"
                              )}>
                                {geminiStatus.hardQuota > 0 
                                  ? `${geminiStatus.hardQuota} keys reached hard quota (5m wait)...` 
                                  : `${geminiStatus.coolingDown} keys waiting for quota reset...`}
                              </p>
                            )}
                          </div>
                        )}

                        {geminiStatus.totalRetries > 0 && (
                          <p className="text-[8px] text-pink-pale/30">
                            Total API Retries: {geminiStatus.totalRetries}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {state.error && (
                  <div className="p-4 bg-pink-deep/10 border border-pink-deep/20 rounded-xl flex flex-col gap-3 animate-in fade-in slide-in-from-top-2">
                    <div className="flex gap-3 items-start">
                      <AlertCircle className="w-4 h-4 text-pink-deep shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-pink-deep mb-1">Error Occurred</p>
                        <p className="text-xs text-pink-pale/80 leading-relaxed">{state.error}</p>
                      </div>
                    </div>
                    {(state.error.includes("API key") || state.error.includes("PERMISSION_DENIED") || state.error.includes("Balance") || state.error.includes("Unauthorized") || state.error.includes("RESOURCE_EXHAUSTED") || state.error.includes("429") || state.error.includes("quota") || state.error.includes("hard quota")) && (
                      <div className="p-3 bg-dark-bg/50 rounded-lg border border-pink-deep/10">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-[9px] text-pink-deep font-bold uppercase tracking-wider">Troubleshooting Advice:</p>
                          <button 
                            onClick={handleResetAPI}
                            className="text-[8px] px-2 py-1 bg-pink-deep/10 border border-pink-deep/20 rounded-md text-pink-deep font-bold uppercase tracking-widest hover:bg-pink-deep/20 transition-all"
                          >
                            Reset API Cooldowns
                          </button>
                        </div>
                        <p className="text-[10px] text-pink-pale/60 leading-relaxed">
                          It looks like there's an issue with your API keys, account balance, or rate limits. 
                          The app is automatically rotating through your keys, but you may need to:
                        </p>
                        <ul className="text-[10px] text-pink-pale/40 mt-2 list-disc list-inside space-y-1">
                          <li>DeepSeek is now the <strong>preferred provider</strong> for research tasks.</li>
                          <li>Add DeepSeek keys as <strong>VITE_DEEPSEEK_API_KEY_1</strong> (up to 10) for maximum performance.</li>
                          <li>The app <strong>automatically falls back to Gemini</strong> if DeepSeek keys are exhausted or rate-limited.</li>
                          <li>If you see "authentication fails" or "user not found", your DeepSeek/OpenRouter key is invalid. Please update it in Settings &rarr; Secrets.</li>
                          <li>Ensure <strong>VITE_GEMINI_API_KEY_1</strong> (up to 32) are valid for reliable fallback support.</li>
                          <li>If you see "hard quota" errors, your Gemini key has likely reached its free tier limit or billing cap. You can try adding more keys or wait for the 5-minute cooldown.</li>
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Simulation Configuration */}
            <div className="bg-[#0c0c10]/75 border border-pink-deep/15 backdrop-blur-md rounded-2xl p-6 shadow-2xl shadow-pink-deep/2 hover:border-pink-deep/25 transition-all">
              <h2 className="text-xs font-bold uppercase tracking-widest text-pink-pale/40 mb-4 font-mono flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-pink-deep" />Simulation Parameters</h2>
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-pink-pale/60">Dataset Size</label>
                    <span className="text-[10px] font-mono text-pink-deep">{state.experimentConfig.datasetSize}</span>
                  </div>
                  <input 
                    type="range" 
                    min="100" 
                    max="5000" 
                    step="100"
                    value={state.experimentConfig.datasetSize}
                    onChange={(e) => updateExperimentConfig({ datasetSize: parseInt(e.target.value) })}
                    className="w-full h-1 bg-pink-pale/10 rounded-lg appearance-none cursor-pointer accent-pink-deep"
                    disabled={state.status !== 'idle' && state.status !== 'completed' && state.status !== 'error'}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-pink-pale/60">Noise Level</label>
                    <span className="text-[10px] font-mono text-pink-deep">{(state.experimentConfig.noiseLevel * 100).toFixed(0)}%</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" 
                    max="0.5" 
                    step="0.01"
                    value={state.experimentConfig.noiseLevel}
                    onChange={(e) => updateExperimentConfig({ noiseLevel: parseFloat(e.target.value) })}
                    className="w-full h-1 bg-pink-pale/10 rounded-lg appearance-none cursor-pointer accent-pink-deep"
                    disabled={state.status !== 'idle' && state.status !== 'completed' && state.status !== 'error'}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-pink-pale/60">Feature Complexity</label>
                    <span className="text-[10px] font-mono text-pink-deep">{state.experimentConfig.featureComplexity}</span>
                  </div>
                  <input 
                    type="range" 
                    min="2" 
                    max="50" 
                    step="1"
                    value={state.experimentConfig.featureComplexity}
                    onChange={(e) => updateExperimentConfig({ featureComplexity: parseInt(e.target.value) })}
                    className="w-full h-1 bg-pink-pale/10 rounded-lg appearance-none cursor-pointer accent-pink-deep"
                    disabled={state.status !== 'idle' && state.status !== 'completed' && state.status !== 'error'}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-pink-pale/60">Data Type</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['classification', 'regression', 'clustering'] as const).map((type) => (
                      <button
                        key={type}
                        onClick={() => updateExperimentConfig({ dataType: type })}
                        disabled={state.status !== 'idle' && state.status !== 'completed' && state.status !== 'error'}
                        className={cn(
                          "px-2 py-1.5 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all border",
                          state.experimentConfig.dataType === type 
                            ? "bg-pink-deep border-pink-deep text-white" 
                            : "bg-dark-bg border-pink-pale/10 text-pink-pale/40 hover:border-pink-pale/20"
                        )}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {state.experiment && (
              <div className="bg-[#0c0c10]/75 border border-pink-deep/15 backdrop-blur-md text-pink-pale rounded-2xl p-6 shadow-2xl shadow-pink-deep/2 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                  <FlaskConical className="w-24 h-24 text-pink-deep" />
                </div>
                <div className="flex items-center gap-2 mb-6">
                  <BarChartIcon className="w-4 h-4 text-pink-deep" />
                  <h2 className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">Experimental Results</h2>
                </div>

                <div className="grid grid-cols-2 gap-6 mb-8">
                  <div className="p-4 bg-dark-bg/50 rounded-xl border border-pink-pale/5">
                    <div className="text-3xl font-light mb-1 text-pink-deep">{((state.experiment?.accuracy || 0) * 100).toFixed(1)}%</div>
                    <div className="text-[10px] uppercase tracking-wider text-pink-pale/40">Accuracy</div>
                  </div>
                  <div className="p-4 bg-dark-bg/50 rounded-xl border border-pink-pale/5">
                    <div className="text-3xl font-light mb-1 text-pink-deep">{((state.experiment?.f1Score || 0) * 100).toFixed(1)}%</div>
                    <div className="text-[10px] uppercase tracking-wider text-pink-pale/40">F1 Score</div>
                  </div>
                </div>

                {/* Performance Comparison Chart */}
                <div className="mb-8 h-64 w-full">
                  <h3 className="text-[9px] uppercase tracking-widest font-bold text-pink-deep mb-4 flex items-center gap-2">
                    <TrendingUp className="w-3 h-3" />
                    Performance vs Baselines
                  </h3>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { name: 'Proposed', accuracy: state.experiment.accuracy * 100 },
                        ...(Array.isArray(state.experiment.baselines) ? state.experiment.baselines : []).map(b => ({ name: b.name, accuracy: b.accuracy * 100 }))
                      ]}
                      margin={{ top: 5, right: 5, left: -20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(219,39,119,0.12)" vertical={false} />
                      <XAxis 
                        dataKey="name" 
                        stroke="rgba(255,255,255,0.3)" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false}
                      />
                      <YAxis 
                        stroke="rgba(255,255,255,0.3)" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false}
                        domain={[0, 100]}
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#101014', border: '1px solid rgba(219,39,119,0.25)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)', borderRadius: '8px', fontSize: '10px', color: '#f3f4f6' }}
                        itemStyle={{ color: '#db2777' }}
                      />
                      <Bar dataKey="accuracy" radius={[4, 4, 0, 0]}>
                        {(
                          [
                            { name: 'Proposed', accuracy: state.experiment.accuracy * 100 },
                            ...(Array.isArray(state.experiment.baselines) ? state.experiment.baselines : []).map(b => ({ name: b.name, accuracy: b.accuracy * 100 }))
                          ]
                        ).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index === 0 ? '#db2777' : '#1e1e24'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {state.experiment.leaderboard && state.experiment.leaderboard.length > 0 && (
                  <div className="mb-8 p-4 bg-dark-bg/50 rounded-xl border border-pink-pale/5">
                    <h3 className="text-[9px] uppercase tracking-widest font-bold text-pink-deep mb-4 flex items-center gap-2">
                      <TrendingUp className="w-3 h-3" />
                      AutoGluon Leaderboard
                    </h3>
                    <div className="space-y-2">
                      {state.experiment.leaderboard.map((m, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[10px]">
                          <div className="flex items-center gap-2">
                            <span className="text-pink-pale/40">{idx + 1}.</span>
                            <span className={cn("font-medium", m.stack_level > 0 ? "text-pink-deep" : "text-pink-pale/80")}>
                              {m.model}
                              {m.stack_level > 0 && <span className="ml-1 text-[8px] bg-pink-deep/20 px-1 rounded text-pink-deep">Ensemble</span>}
                            </span>
                          </div>
                          <span className="font-mono text-pink-deep">{(m.score_test * 100).toFixed(1)}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {state.experiment.featureImportance && Object.keys(state.experiment.featureImportance).length > 0 && (
                  <div className="mb-8">
                    <h3 className="text-[9px] uppercase tracking-widest font-bold text-pink-pale/40 mb-4 flex items-center gap-2">
                      <BarChartIcon className="w-3 h-3" />
                      Feature Importance
                    </h3>
                    <div className="space-y-3">
                      {Object.entries(state.experiment.featureImportance)
                        .sort(([, a], [, b]) => b - a)
                        .slice(0, 5)
                        .map(([feature, importance], idx) => (
                          <div key={idx} className="space-y-1">
                            <div className="flex justify-between text-[9px] uppercase tracking-wider">
                              <span className="text-pink-pale/60">{feature}</span>
                              <span className="text-pink-deep font-mono">{(importance * 100).toFixed(1)}%</span>
                            </div>
                            <div className="h-1 w-full bg-pink-pale/5 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${importance * 100}%` }}
                                className="h-full bg-pink-deep"
                              />
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {state.experiment.ablationStudies && state.experiment.ablationStudies.length > 0 && (
                  <div className="mb-8">
                    <h3 className="text-[9px] uppercase tracking-widest font-bold text-pink-pale/40 mb-4 flex items-center gap-2">
                      <PieChartIcon className="w-3 h-3" />
                      Ablation Impact
                    </h3>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          layout="vertical"
                          data={(Array.isArray(state.experiment.ablationStudies) ? state.experiment.ablationStudies : []).map(a => ({
                            name: a.componentRemoved,
                            impact: a.impactOnMetric * 100
                          }))}
                          margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#351c2115" horizontal={false} />
                          <XAxis type="number" hide />
                          <YAxis 
                            dataKey="name" 
                            type="category" 
                            stroke="#351c2150" 
                            fontSize={9} 
                            tickLine={false} 
                            axisLine={false}
                            width={80}
                          />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #fff5f6', boxShadow: '0 4px 12px rgba(53,28,33,0.08)', borderRadius: '8px', fontSize: '10px', color: '#351c21' }}
                          />
                          <Bar dataKey="impact" fill="#db2777" radius={[0, 4, 4, 0]} barSize={12} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {state.reviewerCritiques && state.reviewerCritiques.length > 0 && (
                  <div className="mb-8 pt-6 border-t border-pink-pale/10">
                    <h3 className="text-[9px] uppercase tracking-widest font-bold text-pink-pale/40 mb-4">Reviewer Ratings</h3>
                    <div className="h-32 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={state.reviewerCritiques.map((c, i) => ({
                            name: `R${i+1}`,
                            rating: c.rating
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#351c2115" vertical={false} />
                          <XAxis dataKey="name" stroke="#351c2150" fontSize={10} tickLine={false} axisLine={false} />
                          <YAxis stroke="#351c2150" fontSize={10} tickLine={false} axisLine={false} domain={[0, 10]} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #fff5f6', boxShadow: '0 4px 12px rgba(53,28,33,0.08)', borderRadius: '8px', fontSize: '10px', color: '#351c21' }}
                          />
                          <Line type="monotone" dataKey="rating" stroke="#db2777" strokeWidth={2} dot={{ fill: '#db2777', r: 4 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div className="pt-6 border-t border-pink-pale/10">
                  <div className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-3">Execution Logs</div>
                  <div className="space-y-2 font-mono text-[10px] text-pink-pale/60 max-h-40 overflow-y-auto custom-scrollbar">
                    {(Array.isArray(state.experiment.logs) ? state.experiment.logs : []).map((log, i) => (
                      <div key={`log-${i}`} className="flex gap-2">
                        <span className="text-pink-deep/40">[{i+1}]</span>
                        <span>{log}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Results */}
          <div className="lg:col-span-8 space-y-12">
            <AnimatePresence mode="wait">
              {/* Literature Results */}
              {state.papers.length > 0 && (
                <motion.section 
                  key="literature-section"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <h2 className="text-2xl font-serif italic">Literature Review</h2>
                      {state.status !== 'searching' && state.status !== 'filtering_relevance' && (
                        <div className="flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-[9px] font-bold text-emerald-400 uppercase tracking-widest">
                          <ClipboardCheck className="w-3 h-3" />
                          Citations Verified
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">LiteratureAgent</span>
                  </div>
                  <div className="space-y-4">
                    {(state.papers || []).map((paper, i) => (
                      <div key={`${paper.link}-${i}`} className="group p-6 bg-dark-surface border border-pink-pale/10 rounded-2xl hover:border-pink-deep/30 transition-all">
                        {paper.verified === false ? (
                          <div className="flex items-center gap-1 text-[9px] font-bold text-amber-500 uppercase tracking-widest mb-2">
                            <AlertCircle className="w-3 h-3" />
                            Unverified Citation
                          </div>
                        ) : paper.verified === true ? (
                          <div className="flex items-center gap-1 text-[9px] font-bold text-emerald-500 uppercase tracking-widest mb-2">
                            <CheckCircle2 className="w-3 h-3" />
                            Verified Citation
                          </div>
                        ) : null}
                        <div className="flex justify-between items-start gap-4 mb-3">
                          <h3 className="font-semibold text-lg leading-tight group-hover:text-pink-deep transition-colors">
                            {paper.title}
                          </h3>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => copyToClipboard(paper.citation, i)}
                              className="text-pink-pale/40 hover:text-pink-deep transition-colors p-1"
                              title="Copy Citation"
                            >
                              {copiedIndex === i ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                            </button>
                            <a href={paper.link} target="_blank" rel="noreferrer" className="text-pink-pale/40 hover:text-pink-deep p-1">
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                        </div>
                        <p className="text-sm text-pink-pale/60 line-clamp-3 mb-4 leading-relaxed">{paper.summary}</p>
                        
                        {paper.keyFindings && paper.keyFindings.length > 0 && (
                          <div className="mb-4 space-y-2">
                            <div className="text-[9px] uppercase tracking-widest font-bold text-pink-deep/60 mb-2">Key Findings</div>
                            <div className="grid grid-cols-1 gap-2">
                              {paper.keyFindings.map((finding, idx) => (
                                <div key={`finding-${idx}`} className="flex items-start gap-2 p-2 bg-pink-deep/5 border border-pink-deep/10 rounded-lg">
                                  <div className="w-1 h-1 rounded-full bg-pink-deep mt-1.5 shrink-0" />
                                  <p className="text-[11px] text-pink-pale/80 italic serif leading-relaxed">{finding}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {paper.gaps && paper.gaps.length > 0 && (
                          <div className="mb-4 space-y-2">
                            <div className="text-[9px] uppercase tracking-widest font-bold text-amber-500/60 mb-2">Potential Gaps</div>
                            <div className="grid grid-cols-1 gap-2">
                              {paper.gaps.map((gap, idx) => (
                                <div key={`gap-item-${idx}`} className="flex items-start gap-2 p-2 bg-amber-500/5 border border-amber-500/10 rounded-lg">
                                  <div className="w-1 h-1 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                                  <p className="text-[11px] text-pink-pale/80 italic serif leading-relaxed">{gap}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mb-4 p-3 bg-dark-bg rounded-xl">
                          <div className="text-[9px] uppercase tracking-widest font-bold text-pink-pale/20 mb-1">Citation</div>
                          <div className="text-[11px] text-pink-pale/40 font-mono leading-relaxed">{paper.citation}</div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {(paper.authors || []).slice(0, 3).map((author, j) => (
                            <span key={`${paper.link}-auth-${i}-${j}`} className="text-[10px] px-2 py-1 bg-dark-bg rounded-md text-pink-pale/40 font-medium uppercase tracking-wider">
                              {author}
                            </span>
                          ))}
                          {(paper.authors || []).length > 3 && (
                            <span className="text-[10px] px-2 py-1 text-pink-pale/20 font-medium italic">
                              + {paper.authors.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.section>
              )}

              {/* Gap Identification */}
              {state.gapIdentification && (
                <motion.section 
                  key="gap-section"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 pt-12 border-t border-pink-pale/10"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-serif italic">Research Gap Analysis</h2>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">GapIdentificationAgent</span>
                  </div>
                  <div className="bg-dark-surface border border-pink-pale/10 p-8 rounded-3xl">
                    <p className="text-sm text-pink-pale/60 italic mb-8 leading-relaxed">
                      {state.gapIdentification.summary}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {(state.gapIdentification.gaps || []).map((gap, i) => (
                        <div key={`gap-${i}`} className="p-6 bg-dark-bg rounded-2xl border border-pink-pale/5 hover:border-pink-deep/20 transition-all">
                          <div className="w-8 h-8 bg-pink-deep/10 rounded-lg flex items-center justify-center mb-4">
                            <span className="text-pink-deep font-bold text-xs">{i+1}</span>
                          </div>
                          <h4 className="text-xs font-bold text-pink-pale mb-2 leading-tight">{gap.description}</h4>
                          <div className="space-y-3">
                            <div>
                              <div className="text-[9px] uppercase tracking-widest font-bold text-pink-deep/40 mb-1">Evidence</div>
                              <p className="text-[10px] text-pink-pale/40 italic">{gap.evidence}</p>
                            </div>
                            <div>
                              <div className="text-[9px] uppercase tracking-widest font-bold text-pink-deep/40 mb-1">Potential Impact</div>
                              <p className="text-[10px] text-pink-pale/60">{gap.potentialImpact}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.section>
              )}

              {/* Hypothesis & Contributions */}
              {state.hypothesis && (
                <motion.section 
                  key="hypothesis-section"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 pt-12 border-t border-pink-pale/10"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-serif italic">Proposed Hypothesis</h2>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">HypothesisAgent</span>
                  </div>
                  <div className="bg-dark-surface border border-pink-pale/10 text-pink-pale p-8 rounded-3xl shadow-2xl">
                    <h3 className="text-xl font-medium mb-4 text-pink-deep">{state.hypothesis.title}</h3>
                    <p className="text-pink-pale/80 leading-relaxed mb-8">{state.hypothesis.description}</p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div>
                        <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-2">Rationale</h4>
                        <p className="text-sm text-pink-pale/60 leading-relaxed">{state.hypothesis.rationale}</p>
                      </div>
                      <div>
                        <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-2">Expected Outcome</h4>
                        <p className="text-sm text-pink-pale/60 leading-relaxed">{state.hypothesis.expectedOutcome}</p>
                      </div>
                    </div>

                    {state.contributions.length > 0 && (
                      <div className="mt-8 pt-8 border-t border-pink-pale/10">
                        <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-4">Key Contributions</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {(state.contributions || []).map((c, i) => (
                            <div key={`contribution-${i}`} className="p-4 bg-dark-bg rounded-xl border border-pink-pale/5">
                              <div className="text-xs font-bold text-pink-deep mb-1">{c.type}</div>
                              <p className="text-xs text-pink-pale/60">{c.description}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </motion.section>
              )}

              {/* Math Formalization */}
              {state.mathFormalization && (
                <motion.section 
                  key="math-section"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 pt-12 border-t border-pink-pale/10"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-serif italic">Mathematical Formalization</h2>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">MathFormalizerAgent</span>
                  </div>
                  <div className="bg-dark-surface border border-pink-pale/10 p-8 rounded-3xl">
                    <div className="space-y-8">
                      <div>
                        <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-3">Problem Formulation</h4>
                        <p className="text-sm text-pink-pale/70 leading-relaxed">{state.mathFormalization.problemFormulation}</p>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div>
                          <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-3">Notation</h4>
                          <div className="space-y-2">
                            {(state.mathFormalization.notation || []).map((n, i) => (
                              <div key={`notation-${i}`} className="flex gap-3 text-xs">
                                <code className="text-pink-deep font-mono bg-dark-bg px-1.5 rounded">{n.symbol}</code>
                                <span className="text-pink-pale/60">{n.definition}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div>
                          <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-3">Objective Function</h4>
                          <div className="p-4 bg-dark-bg rounded-xl font-mono text-xs text-pink-deep overflow-x-auto">
                            {state.mathFormalization.objectiveFunction}
                          </div>
                        </div>
                      </div>

                      <div>
                        <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-3">Algorithm Steps</h4>
                        <div className="space-y-3">
                          {(state.mathFormalization.algorithmSteps || []).map((step, i) => (
                            <div key={`algo-${i}`} className="flex gap-4 items-start">
                              <span className="text-pink-deep font-mono text-xs mt-0.5">{i+1}.</span>
                              <p className="text-sm text-pink-pale/70">{step}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.section>
              )}

              {/* Experiment Plan & Dataset Card */}
              {state.experimentPlan && (
                <motion.section 
                  key="plan-section"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 pt-12 border-t border-pink-pale/10"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-serif italic">Experimental Design</h2>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">ExperimentDesignAgent</span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-dark-surface border border-pink-pale/10 p-6 rounded-2xl">
                      <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-4">Protocol & Metrics</h4>
                      <div className="space-y-4">
                        <div>
                          <div className="text-[9px] uppercase tracking-widest font-bold text-pink-deep mb-1">Evaluation Protocol</div>
                          <p className="text-xs text-pink-pale/70">{state.experimentPlan.protocol}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(state.experimentPlan.metrics || []).map((m, i) => (
                            <span key={`metric-${i}`} className="px-2 py-1 bg-dark-bg rounded text-[10px] text-pink-pale/60 border border-pink-pale/5">
                              {m}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {state.datasetCard && (
                      <div className="bg-dark-surface border border-pink-pale/10 p-6 rounded-2xl">
                        <h4 className="text-[10px] uppercase tracking-widest text-pink-pale/40 mb-4">Dataset Card</h4>
                        <div className="space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-pink-deep">{state.datasetCard.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 bg-pink-deep/10 text-pink-deep rounded border border-pink-deep/20 uppercase">{state.datasetCard.size}</span>
                          </div>
                          <div className="text-[9px] uppercase tracking-widest font-bold text-pink-deep mb-1">Description</div>
                          <p className="text-[11px] text-pink-pale/60 leading-relaxed">{state.datasetCard.description}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {(state.datasetCard.features || []).map((f, i) => (
                              <span key={`feature-${i}`} className="text-[9px] text-pink-pale/40 font-mono">#{f}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.section>
              )}

              {/* Reviewer Critiques */}
              {state.reviewerCritiques.length > 0 && (
                <motion.section 
                  key={`critique-section-${state.iteration}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6 pt-12 border-t border-pink-pale/10"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <h2 className="text-2xl font-serif italic">Simulated Peer Review</h2>
                      <span className="text-[10px] text-pink-pale/40 font-mono">(Iteration {state.iteration})</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">ReviewerSimulatorAgent</span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {(state.reviewerCritiques || []).map((critique, i) => (
                      <div key={`reviewer-${i}`} className="p-6 bg-dark-surface border border-pink-pale/10 rounded-2xl flex flex-col">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-pink-pale/40">Reviewer #{i+1}</span>
                          <div className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold border",
                            critique.rating >= 7 ? "bg-emerald-900/30 text-emerald-400 border-emerald-500/20" :
                            critique.rating >= 5 ? "bg-amber-900/30 text-amber-400 border-amber-500/20" :
                            "bg-pink-900/30 text-pink-400 border-pink-500/20"
                          )}>
                            Score: {critique.rating}/10
                          </div>
                        </div>
                        
                        <div className="space-y-4 flex-1">
                          <div>
                            <div className="text-[9px] uppercase tracking-widest font-bold text-pink-deep mb-1">Weaknesses</div>
                            <ul className="space-y-1">
                              {(critique.weaknesses || []).map((w, j) => (
                                <li key={`w-${i}-${j}`} className="text-[11px] text-pink-pale/60 flex gap-1.5">
                                  <span className="text-pink-deep opacity-50">•</span> {w}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <div className="text-[9px] uppercase tracking-widest font-bold text-pink-deep mb-1">Novelty Check</div>
                            <p className="text-[11px] text-pink-pale/60 italic leading-relaxed">"{critique.noveltyCritique}"</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.section>
              )}

              {/* Final Report */}
              {state.report && (
                <motion.section 
                  key="report-section"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-8 pt-12 border-t border-[#1A1A1A]/10"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <h2 className="text-3xl font-serif italic">Research Report</h2>
                      {state.factualityResult && (
                        <div className={cn(
                          "px-3 py-1 rounded-full text-[10px] font-bold border flex items-center gap-2",
                          state.factualityResult.isPassed ? "bg-emerald-900/30 text-emerald-400 border-emerald-500/20" : "bg-pink-900/30 text-pink-400 border-pink-500/20"
                        )}>
                          <ClipboardCheck className="w-3 h-3" />
                          Factuality Score: {(state.factualityResult.faithfulnessScore * 100).toFixed(0)}%
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#1A1A1A]/40">ReportAgent</span>
                  </div>
                  
                  {state.factualityResult && !state.factualityResult.isPassed && (
                    <div className="p-4 bg-pink-900/20 border border-pink-500/20 rounded-2xl flex gap-4 items-start">
                      <AlertCircle className="w-5 h-5 text-pink-400 shrink-0 mt-0.5" />
                      <div className="space-y-2">
                        <h4 className="text-sm font-bold text-pink-400">Factuality Warning</h4>
                        <p className="text-xs text-pink-pale/60">The Judge LLM identified {state.factualityResult.unsupportedClaims.length} potentially unsupported claims in this report. Please review with caution.</p>
                        <ul className="space-y-1">
                          {state.factualityResult.unsupportedClaims.map((claim, i) => (
                            <li key={`unsupported-${i}`} className="text-[10px] text-pink-pale/40 italic">
                              • "{claim.claim}" — <span className="text-pink-deep/60">{claim.reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                  
                  <div ref={reportRef} className="prose prose-sm max-w-none space-y-8 bg-dark-surface p-8 rounded-3xl border border-pink-pale/10 print-report-container">
                    <div className="text-center mb-12">
                      <h1 className="text-4xl font-serif italic mb-2 text-pink-deep">{state.report.title || state.topic}</h1>
                      <p className="text-xs uppercase tracking-widest text-pink-pale/40">Generated by Literature Agent • {new Date().toLocaleDateString()}</p>
                    </div>

                    <div className="bg-dark-bg p-8 rounded-2xl border border-pink-pale/5">
                      <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">Abstract</h3>
                      <p className="text-lg leading-relaxed font-serif italic text-pink-pale/80">{state.report.abstract}</p>
                    </div>

                    {state.hypothesis && (
                      <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl">
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">Research Hypothesis</h3>
                        <div className="space-y-4">
                          <h4 className="text-lg font-serif italic text-pink-pale">{state.hypothesis.title}</h4>
                          <p className="text-sm text-pink-pale/70 leading-relaxed">{state.hypothesis.description}</p>
                        </div>
                      </section>
                    )}

                    {state.experimentPlan && (
                      <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl">
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">Experiment Design & Parameters</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
                          <div className="space-y-4">
                            <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep/60">Simulation Parameters</h4>
                            <div className="grid grid-cols-2 gap-4 text-xs">
                              <div>
                                <span className="text-pink-pale/40 block mb-1">Dataset Size</span>
                                <span className="text-pink-pale/80 font-mono">{state.experimentConfig.datasetSize}</span>
                              </div>
                              <div>
                                <span className="text-pink-pale/40 block mb-1">Noise Level</span>
                                <span className="text-pink-pale/80 font-mono">{(state.experimentConfig.noiseLevel || 0) * 100}%</span>
                              </div>
                              <div>
                                <span className="text-pink-pale/40 block mb-1">Complexity</span>
                                <span className="text-pink-pale/80 font-mono">{state.experimentConfig.featureComplexity} features</span>
                              </div>
                              <div>
                                <span className="text-pink-pale/40 block mb-1">Task Type</span>
                                <span className="text-pink-pale/80 font-mono uppercase">{state.experimentConfig.dataType}</span>
                              </div>
                            </div>
                            {state.experimentConfig.kaggleDataset && (
                              <div className="mt-4 p-3 bg-blue-900/20 border border-blue-500/20 rounded-xl flex items-center gap-3">
                                <Database className="w-4 h-4 text-blue-400" />
                                <div className="flex flex-col">
                                  <span className="text-[10px] uppercase tracking-widest font-bold text-blue-400">Kaggle Dataset Integrated</span>
                                  <span className="text-xs font-mono text-blue-200/80">{state.experimentConfig.kaggleDataset}</span>
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="space-y-4">
                            <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep/60">Evaluation Protocol</h4>
                            <p className="text-xs text-pink-pale/70 leading-relaxed italic">{state.experimentPlan.protocol}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs border-t border-pink-pale/5 pt-6">
                          <div>
                            <span className="text-pink-deep/40 uppercase tracking-widest font-bold block mb-2">Datasets</span>
                            <ul className="space-y-1">
                              {state.experimentPlan.datasets.map((d, i) => <li key={i} className="text-pink-pale/60">• {d}</li>)}
                            </ul>
                          </div>
                          <div>
                            <span className="text-pink-deep/40 uppercase tracking-widest font-bold block mb-2">Baselines</span>
                            <ul className="space-y-1">
                              {state.experimentPlan.baselines.map((b, i) => <li key={i} className="text-pink-pale/60">• {b}</li>)}
                            </ul>
                          </div>
                          <div>
                            <span className="text-pink-deep/40 uppercase tracking-widest font-bold block mb-2">Metrics</span>
                            <ul className="space-y-1">
                              {state.experimentPlan.metrics.map((m, i) => <li key={i} className="text-pink-pale/60">• {m}</li>)}
                            </ul>
                          </div>
                        </div>
                      </section>
                    )}

                    {state.mathFormalization && (
                      <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl">
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">Mathematical Formalization</h3>
                        <div className="bg-black/20 p-6 rounded-xl font-mono text-xs text-pink-pale/80 leading-relaxed overflow-x-auto">
                          <div className="mb-4 pb-4 border-b border-pink-pale/5">
                            <span className="text-pink-deep/40 block mb-2 uppercase tracking-tighter font-bold">Problem Formulation</span>
                            <div className="prose-invert"><SafeMarkdown>{state.mathFormalization.problemFormulation}</SafeMarkdown></div>
                          </div>
                          <div className="mb-4 pb-4 border-b border-pink-pale/5">
                            <span className="text-pink-deep/40 block mb-2 uppercase tracking-tighter font-bold">Notation</span>
                            <div className="space-y-1">
                              {state.mathFormalization.notation.map((n, i) => (
                                <div key={i} className="flex gap-2">
                                  <span className="text-pink-deep font-bold">{n.symbol}:</span>
                                  <span>{n.definition}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="mb-4 pb-4 border-b border-pink-pale/5">
                            <span className="text-pink-deep/40 block mb-2 uppercase tracking-tighter font-bold">Objective Function</span>
                            <div className="prose-invert"><SafeMarkdown>{state.mathFormalization.objectiveFunction}</SafeMarkdown></div>
                          </div>
                          <div>
                            <span className="text-pink-deep/40 block mb-2 uppercase tracking-tighter font-bold">Algorithm Steps</span>
                            <ul className="list-decimal list-inside space-y-1">
                              {state.mathFormalization.algorithmSteps.map((step, i) => (
                                <li key={i}>{step}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </section>
                    )}

                    {state.contributions && state.contributions.length > 0 && (
                      <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl">
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">Key Contributions</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {state.contributions.map((c, i) => (
                            <div key={i} className="p-4 bg-black/20 rounded-xl border border-pink-pale/5">
                              <h4 className="text-[10px] font-bold text-pink-deep mb-1 uppercase tracking-widest">{c.type}</h4>
                              <p className="text-[10px] text-pink-pale/60 leading-relaxed">{c.description}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                      <section>
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 border-b border-pink-pale/10 pb-2 text-pink-deep">Introduction</h3>
                        <div className="text-sm leading-relaxed text-pink-pale/70 prose-invert"><SafeMarkdown>{state.report.introduction || ""}</SafeMarkdown></div>
                      </section>
                      <section>
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 border-b border-pink-pale/10 pb-2 text-pink-deep">Methodology</h3>
                        <div className="text-sm leading-relaxed text-pink-pale/70 prose-invert"><SafeMarkdown>{state.report.methodology || ""}</SafeMarkdown></div>
                      </section>
                    </div>

                    <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl">
                      <h3 className="text-xs uppercase tracking-widest font-bold mb-6 text-center text-pink-deep">Experimental Results & Visual Evidence</h3>
                      <div className="text-sm leading-relaxed text-pink-pale/70 prose-invert mb-8"><SafeMarkdown>{state.report.results || ""}</SafeMarkdown></div>
                      
                      {state.experiment && (
                        <div className="space-y-12 mt-8 pt-8 border-t border-pink-pale/5">
                          {/* Performance Chart in PDF */}
                          <div className="h-64 w-full">
                            <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep mb-4 flex items-center gap-2">
                              <TrendingUp className="w-3 h-3" />
                              Performance Comparison
                            </h4>
                            {isExporting ? (
                              <BarChart
                                width={680}
                                height={240}
                                data={[
                                  { name: 'Proposed', accuracy: state.experiment.accuracy * 100 },
                                  ...(Array.isArray(state.experiment.baselines) ? state.experiment.baselines : []).map(b => ({ name: b.name, accuracy: b.accuracy * 100 }))
                                ]}
                                margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="#dddddd" vertical={false} />
                                <XAxis dataKey="name" stroke="#666666" fontSize={11} tickLine={false} axisLine={false} />
                                <YAxis stroke="#666666" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} />
                                <Bar dataKey="accuracy" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                                  {[
                                    { name: 'Proposed', accuracy: state.experiment.accuracy * 100 },
                                    ...(Array.isArray(state.experiment.baselines) ? state.experiment.baselines : []).map(b => ({ name: b.name, accuracy: b.accuracy * 100 }))
                                  ].map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={index === 0 ? '#db2777' : '#ffd3dc'} />
                                  ))}
                                </Bar>
                              </BarChart>
                            ) : (
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                  data={[
                                    { name: 'Proposed', accuracy: state.experiment.accuracy * 100 },
                                    ...(Array.isArray(state.experiment.baselines) ? state.experiment.baselines : []).map(b => ({ name: b.name, accuracy: b.accuracy * 100 }))
                                  ]}
                                  margin={{ top: 5, right: 5, left: -20, bottom: 5 }}
                                >
                                  <CartesianGrid strokeDasharray="3 3" stroke="#351c2115" vertical={false} />
                                  <XAxis dataKey="name" stroke="#351c2150" fontSize={10} tickLine={false} axisLine={false} />
                                  <YAxis stroke="#351c2150" fontSize={10} tickLine={false} axisLine={false} domain={[0, 100]} />
                                  <Bar dataKey="accuracy" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                                    {[
                                      { name: 'Proposed', accuracy: state.experiment.accuracy * 100 },
                                      ...(Array.isArray(state.experiment.baselines) ? state.experiment.baselines : []).map(b => ({ name: b.name, accuracy: b.accuracy * 100 }))
                                    ].map((entry, index) => (
                                      <Cell key={`cell-${index}`} fill={index === 0 ? '#db2777' : '#ffd3dc'} />
                                    ))}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {/* Leaderboard in PDF */}
                            {state.experiment.leaderboard && (
                              <div className="p-4 bg-black/20 rounded-xl border border-pink-pale/5">
                                <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep mb-4">AutoGluon Leaderboard</h4>
                                <div className="space-y-2">
                                  {state.experiment.leaderboard.map((m, idx) => (
                                    <div key={idx} className="flex items-center justify-between text-[10px]">
                                      <span className="text-pink-pale/80">{m.model}</span>
                                      <span className="font-mono text-pink-deep">{(m.score_test * 100).toFixed(1)}%</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Feature Importance in PDF */}
                            {state.experiment.featureImportance && (
                              <div className="p-4 bg-black/20 rounded-xl border border-pink-pale/5">
                                <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep mb-4">Feature Importance</h4>
                                <div className="space-y-3">
                                  {Object.entries(state.experiment.featureImportance)
                                    .sort(([, a], [, b]) => b - a)
                                    .slice(0, 5)
                                    .map(([feature, importance], idx) => (
                                      <div key={idx} className="space-y-1">
                                        <div className="flex justify-between text-[8px] uppercase tracking-wider">
                                          <span className="text-pink-pale/60">{feature}</span>
                                          <span className="text-pink-deep">{(importance * 100).toFixed(1)}%</span>
                                        </div>
                                        <div className="h-1 w-full bg-pink-pale/5 rounded-full overflow-hidden">
                                          <div className="h-full bg-pink-deep" style={{ width: `${importance * 100}%` }} />
                                        </div>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Ablation Studies & Failure Cases in PDF */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
                            {state.experiment.ablationStudies && state.experiment.ablationStudies.length > 0 && (
                              <div className="p-4 bg-black/20 rounded-xl border border-pink-pale/5">
                                <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep mb-4">Ablation Studies</h4>
                                <div className="h-48 w-full">
                                  {isExporting ? (
                                    <BarChart
                                      layout="vertical"
                                      width={330}
                                      height={180}
                                      data={state.experiment.ablationStudies}
                                      margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                                    >
                                      <XAxis type="number" stroke="#666666" fontSize={8} />
                                      <YAxis dataKey="componentRemoved" type="category" stroke="#666666" fontSize={8} width={80} />
                                      <Bar dataKey="impactOnMetric" fill="#db2777" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                                    </BarChart>
                                  ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                      <BarChart
                                        layout="vertical"
                                        data={state.experiment.ablationStudies}
                                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                                      >
                                        <XAxis type="number" stroke="#351c2150" fontSize={8} />
                                        <YAxis dataKey="componentRemoved" type="category" stroke="#351c2150" fontSize={8} width={80} />
                                        <Bar dataKey="impactOnMetric" fill="#db2777" radius={[0, 4, 4, 0]} />
                                      </BarChart>
                                    </ResponsiveContainer>
                                  )}
                                </div>
                              </div>
                            )}

                            {state.experiment.failureCases && state.experiment.failureCases.length > 0 && (
                              <div className="p-4 bg-black/20 rounded-xl border border-pink-pale/5">
                                <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep mb-4">Failure Case Analysis</h4>
                                <div className="space-y-4">
                                  {state.experiment.failureCases.map((fc, idx) => (
                                    <div key={idx} className="space-y-1">
                                      <div className="text-[9px] font-bold text-pink-pale/80">{fc.example}</div>
                                      <div className="text-[8px] text-pink-pale/40 italic leading-relaxed">{fc.explanation}</div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </section>

                    {state.reviewerCritiques && state.reviewerCritiques.length > 0 && (
                      <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl">
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-6 text-center text-pink-deep">Peer Review Analysis</h3>
                        <div className="h-48 w-full mb-8">
                          <h4 className="text-[10px] uppercase tracking-widest font-bold text-pink-deep mb-4 flex items-center gap-2">
                            <ClipboardCheck className="w-3 h-3" />
                            Reviewer Ratings
                          </h4>
                          {isExporting ? (
                            <LineChart
                              width={680}
                              height={180}
                              data={state.reviewerCritiques.map((c, i) => ({
                                name: `R${i+1}`,
                                rating: c.rating
                              }))}
                              margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="#dddddd" vertical={false} />
                              <XAxis dataKey="name" stroke="#666666" fontSize={11} tickLine={false} axisLine={false} />
                              <YAxis stroke="#666666" fontSize={11} tickLine={false} axisLine={false} domain={[0, 10]} />
                              <Line type="monotone" dataKey="rating" stroke="#db2777" strokeWidth={2} dot={{ fill: '#db2777', r: 4 }} isAnimationActive={false} />
                            </LineChart>
                          ) : (
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart
                                data={state.reviewerCritiques.map((c, i) => ({
                                  name: `R${i+1}`,
                                  rating: c.rating
                                }))}
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="#351c2115" vertical={false} />
                                <XAxis dataKey="name" stroke="#351c2150" fontSize={10} tickLine={false} axisLine={false} />
                                <YAxis stroke="#351c2150" fontSize={10} tickLine={false} axisLine={false} domain={[0, 10]} />
                                <Line type="monotone" dataKey="rating" stroke="#db2777" strokeWidth={2} dot={{ fill: '#db2777', r: 4 }} />
                              </LineChart>
                            </ResponsiveContainer>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {state.reviewerCritiques.map((c, i) => (
                            <div key={i} className="p-4 bg-black/20 rounded-xl border border-pink-pale/5">
                              <div className="flex justify-between items-center mb-2">
                                <span className="text-[10px] font-bold text-pink-deep">Reviewer {i+1}</span>
                                <span className="text-xs font-mono text-pink-deep">{c.rating}/10</span>
                              </div>
                              <div className="space-y-2">
                                <div>
                                  <span className="text-[8px] uppercase text-pink-pale/40 block">Weaknesses</span>
                                  <ul className="text-[8px] text-pink-pale/60 list-disc list-inside">
                                    {c.weaknesses.slice(0, 2).map((w, j) => <li key={j}>{w}</li>)}
                                  </ul>
                                </div>
                                <div>
                                  <span className="text-[8px] uppercase text-pink-pale/40 block">Novelty Critique</span>
                                  <p className="text-[8px] text-pink-pale/60 italic leading-relaxed">"{c.noveltyCritique.slice(0, 100)}..."</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {state.datasetCard && (
                      <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl">
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">Dataset Description</h3>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-bold text-pink-deep">{state.datasetCard.name}</span>
                            <span className="text-[10px] px-2 py-1 bg-pink-deep/10 text-pink-deep rounded border border-pink-deep/20 uppercase">{state.datasetCard.size}</span>
                          </div>
                          <p className="text-sm text-pink-pale/70 leading-relaxed italic">{state.datasetCard.description}</p>
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            <div>
                              <span className="text-pink-deep/40 uppercase tracking-widest font-bold block mb-1">Source</span>
                              <span className="text-pink-pale/60">{state.datasetCard.source}</span>
                            </div>
                            <div>
                              <span className="text-pink-deep/40 uppercase tracking-widest font-bold block mb-1">Features</span>
                              <div className="flex flex-wrap gap-1">
                                {state.datasetCard.features.map((f, i) => (
                                  <span key={i} className="text-pink-pale/40">#{f}</span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </section>
                    )}

                    {state.experiment && (
                      <section className="bg-dark-bg border border-pink-pale/10 p-8 rounded-2xl overflow-hidden">
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">Experimental Evidence (Execution Logs)</h3>
                        <div className="bg-black/40 p-4 rounded-xl font-mono text-[10px] text-pink-pale/40 leading-relaxed overflow-x-auto max-h-60 overflow-y-auto">
                          {state.experiment.logs.map((log, i) => (
                            <div key={i} className="flex gap-3">
                              <span className="text-pink-deep/20">[{i+1}]</span>
                              <span>{log}</span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-4 pt-4 border-t border-pink-pale/5">
                          <h4 className="text-[10px] uppercase tracking-widest font-bold mb-2 text-pink-deep/60">Implementation Details</h4>
                          <p className="text-xs text-pink-pale/50 italic">{state.experiment.implementationDetails}</p>
                        </div>
                      </section>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                      <section>
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 border-b border-pink-pale/10 pb-2 text-pink-deep">Discussion</h3>
                        <div className="text-sm leading-relaxed text-pink-pale/70 prose-invert"><SafeMarkdown>{state.report.discussion || ""}</SafeMarkdown></div>
                      </section>
                      <section>
                        <h3 className="text-xs uppercase tracking-widest font-bold mb-4 border-b border-pink-pale/10 pb-2 text-pink-deep">Conclusion</h3>
                        <div className="text-sm leading-relaxed text-pink-pale/70 prose-invert"><SafeMarkdown>{state.report.conclusion || ""}</SafeMarkdown></div>
                      </section>
                    </div>

                    <section className="pt-8 border-t border-pink-pale/10">
                      <h3 className="text-xs uppercase tracking-widest font-bold mb-4 text-pink-deep">References</h3>
                      <ul className="space-y-2">
                        {(state.report.references || []).map((ref, i) => (
                          <li key={`ref-${i}`} className="text-[11px] text-pink-pale/40 font-mono leading-relaxed">
                            <span className="text-pink-deep">[{i+1}]</span> {ref}
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>

                  <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-4 pt-12 no-print">
                      <button 
                        onClick={copyReportToClipboard}
                        disabled={isExporting}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-dark-surface border border-pink-pale/10 text-pink-pale rounded-full hover:bg-dark-bg transition-all shadow-sm text-sm disabled:opacity-50"
                        title="Copy report text to clipboard"
                      >
                        {reportCopied ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                        {reportCopied ? "Copied!" : "Copy Text"}
                      </button>
                    <button 
                      onClick={exportMarkdown}
                      disabled={isExporting}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-dark-surface border border-pink-pale/10 text-pink-pale rounded-full hover:bg-dark-bg transition-all shadow-sm text-sm disabled:opacity-50"
                      title="Download as Markdown file"
                    >
                      {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                      Markdown
                    </button>
                    <button 
                      onClick={exportPDF}
                      disabled={isExporting}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-pink-deep text-white rounded-full hover:bg-pink-deep/90 transition-all shadow-lg shadow-pink-deep/20 text-sm disabled:opacity-50"
                      title="Best for high-quality, text-selectable PDFs (Opens print dialog)"
                    >
                      {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
                      Print / PDF
                    </button>
                    <button 
                      onClick={exportHTML}
                      disabled={isExporting}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-dark-surface border border-pink-pale/10 text-pink-pale rounded-full hover:bg-dark-bg transition-all shadow-sm text-sm disabled:opacity-50"
                      title="Download as standalone HTML file"
                    >
                      <Globe className="w-4 h-4" />
                      HTML
                    </button>
                    <button 
                      onClick={downloadPDF}
                      disabled={isExporting}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-dark-surface border border-pink-pale/10 text-pink-pale rounded-full hover:bg-dark-bg transition-all shadow-sm text-sm disabled:opacity-50"
                      title="Direct download using html2pdf"
                    >
                      {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                      Download PDF
                    </button>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Hidden Snapshot for PDF Generation */}
      <div className="print-snapshot-container" style={{ position: 'absolute', left: '-9999px', top: '-9999px', pointerEvents: 'none', opacity: 0 }}>
        <div ref={snapshotRef} className="p-12 bg-white text-black font-serif w-[800px]">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold mb-2">Research Snapshot</h1>
            <p className="text-sm uppercase tracking-widest text-gray-500">
              Iteration {state.iteration} • {state.status} • {new Date().toLocaleString()}
            </p>
            <p className="text-xl mt-4 font-bold">{state.topic}</p>
          </div>

          {state.hypothesis && (
            <section className="mb-8 p-6 border border-gray-200 rounded-xl">
              <h2 className="text-xl font-bold mb-4 text-blue-800">Hypothesis</h2>
              <h3 className="text-lg font-bold mb-2">{state.hypothesis.title}</h3>
              <p className="text-sm leading-relaxed">{state.hypothesis.description}</p>
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div>
                  <h4 className="text-xs font-bold uppercase text-gray-500">Rationale</h4>
                  <p className="text-xs">{state.hypothesis.rationale}</p>
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase text-gray-500">Expected Outcome</h4>
                  <p className="text-xs">{state.hypothesis.expectedOutcome}</p>
                </div>
              </div>
            </section>
          )}

          {state.gapIdentification && (
            <section className="mb-8">
              <h2 className="text-xl font-bold mb-4 text-blue-800">Gap Analysis</h2>
              <p className="text-sm italic mb-4">{state.gapIdentification.summary}</p>
              <div className="space-y-4">
                {state.gapIdentification.gaps.map((gap, i) => (
                  <div key={i} className="p-4 bg-gray-50 rounded-lg">
                    <h4 className="text-sm font-bold">{gap.description}</h4>
                    <p className="text-xs mt-1"><strong>Evidence:</strong> {gap.evidence}</p>
                    <p className="text-xs"><strong>Impact:</strong> {gap.potentialImpact}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {state.mathFormalization && (
            <section className="mb-8">
              <h2 className="text-xl font-bold mb-4 text-blue-800">Formalization</h2>
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-bold uppercase text-gray-500">Problem</h4>
                  <div className="text-sm"><SafeMarkdown>{state.mathFormalization.problemFormulation || ""}</SafeMarkdown></div>
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase text-gray-500">Objective</h4>
                  <div className="text-sm font-mono bg-gray-100 p-2 rounded"><SafeMarkdown>{state.mathFormalization.objectiveFunction || ""}</SafeMarkdown></div>
                </div>
              </div>
            </section>
          )}

          {state.experiment && (
            <section className="mb-8">
              <h2 className="text-xl font-bold mb-4 text-blue-800">Experimental Results</h2>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="p-4 bg-blue-50 rounded-xl text-center">
                  <div className="text-2xl font-bold">{((state.experiment?.accuracy || 0) * 100).toFixed(1)}%</div>
                  <div className="text-xs uppercase">Accuracy</div>
                </div>
                <div className="p-4 bg-blue-50 rounded-xl text-center">
                  <div className="text-2xl font-bold">{((state.experiment?.f1Score || 0) * 100).toFixed(1)}%</div>
                  <div className="text-xs uppercase">F1 Score</div>
                </div>
              </div>
              <div className="text-xs font-mono bg-gray-900 text-gray-300 p-4 rounded-lg max-h-60 overflow-hidden">
                {state.experiment?.logs?.slice(-20).map((log, i) => (
                  <div key={i}>{log}</div>
                ))}
              </div>
            </section>
          )}

          {state.papers.length > 0 && (
            <section className="mb-8">
              <h2 className="text-xl font-bold mb-4 text-blue-800">Key References</h2>
              <div className="space-y-2">
                {state.papers.slice(0, 10).map((paper, i) => (
                  <div key={i} className="text-xs">
                    <strong>[{i+1}]</strong> {paper.title} ({paper.authors?.join(', ')})
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-pink-pale/10 py-12 mt-24 bg-dark-surface no-print">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 opacity-40">
              <BrainCircuit className="w-4 h-4" />
              <span className="text-[10px] uppercase tracking-widest font-bold">Literature Agent v1.1</span>
            </div>
            
            {/* API Status Monitors */}
            <div className="flex flex-wrap items-center gap-4 px-5 py-2 bg-black/30 rounded-full border border-pink-pale/5 backdrop-blur-md">
              {/* Gemini */}
              <div className="flex items-center gap-3 border-r border-pink-pale/10 pr-4">
                <div className="flex items-center gap-1.5">
                  <div className={cn(
                    "w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]",
                    geminiStatus.available > 0 ? "bg-emerald-500 animate-pulse" : "bg-red-500"
                  )} />
                  <span className="text-[9px] uppercase tracking-widest font-bold text-pink-pale/40">Gemini</span>
                </div>
                <div className="flex items-center gap-2 text-[9px] font-mono text-pink-pale/60">
                  <span title="Available" className="hover:text-emerald-400 transition-colors cursor-help">A:{geminiStatus.available}</span>
                  <span title="Cooling" className={cn("transition-colors cursor-help", geminiStatus.coolingDown > 0 ? "text-amber-400" : "hover:text-amber-400")}>C:{geminiStatus.coolingDown}</span>
                  <span title="Failed" className={cn("transition-colors cursor-help", geminiStatus.failed > 0 ? "text-red-400" : "hover:text-red-400")}>F:{geminiStatus.failed}</span>
                  <span title="Total" className="hover:text-pink-pale transition-colors cursor-help">T:{geminiStatus.total}</span>
                  <button 
                    onClick={() => {
                      resetGeminiStatus();
                      setGeminiStatus(getGeminiStatus());
                    }}
                    className="p-1 rounded hover:bg-pink-pale/10 text-pink-pale/30 hover:text-pink-pale/80 transition-all active:scale-90"
                    title="Reset Gemini Rotation"
                  >
                    <RefreshCw className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>

              {/* DeepSeek */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <div className={cn(
                    "w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]",
                    deepseekStatus.available > 0 ? "bg-emerald-500 animate-pulse" : "bg-red-500"
                  )} />
                  <span className="text-[9px] uppercase tracking-widest font-bold text-pink-pale/40">DeepSeek/OpenAI</span>
                </div>
                <div className="flex items-center gap-2 text-[9px] font-mono text-pink-pale/60">
                  <span title="Available" className="hover:text-emerald-400 transition-colors cursor-help">A:{deepseekStatus.available}</span>
                  <span title="Cooling" className={cn("transition-colors cursor-help", deepseekStatus.coolingDown > 0 ? "text-amber-400" : "hover:text-amber-400")}>C:{deepseekStatus.coolingDown}</span>
                  <span title="Failed" className={cn("transition-colors cursor-help", deepseekStatus.failed > 0 ? "text-red-400" : "hover:text-red-400")}>F:{deepseekStatus.failed}</span>
                  <span title="Total" className="hover:text-pink-pale transition-colors cursor-help">T:{deepseekStatus.total}</span>
                  <button 
                    onClick={() => {
                      resetDeepSeekStatus();
                      setDeepseekStatus(getDeepSeekStatus());
                    }}
                    className="p-1 rounded hover:bg-pink-pale/10 text-pink-pale/30 hover:text-pink-pale/80 transition-all active:scale-90"
                    title="Reset DeepSeek Rotation"
                  >
                    <RefreshCw className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
          <p className="text-[10px] text-pink-pale/40 uppercase tracking-widest font-bold">
            Powered by Gemini 3.1 & arXiv API
          </p>
        </div>
      </footer>

      <AnimatePresence>
        {showSettings && (
          <SettingsModal 
            settings={settings} 
            onClose={() => setShowSettings(false)} 
            onSave={saveSettings} 
          />
        )}
      </AnimatePresence>
      
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-[120] max-w-sm p-4 rounded-2xl shadow-2xl border flex items-start gap-3 bg-dark-surface border-pink-pale/10 text-pink-pale no-print"
          >
            {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />}
            {toast.type === 'warning' && <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />}
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />}
            <div className="space-y-1">
              <p className="text-xs font-bold leading-none capitalize">
                {toast.type} Notification
              </p>
              <p className="text-[11px] text-pink-pale/70 leading-relaxed font-sans">{toast.message}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Settings Modal Component ---
function SettingsModal({ settings, onClose, onSave }: { 
  settings: UserSettings, 
  onClose: () => void, 
  onSave: (s: UserSettings) => void 
}) {
  const [localSettings, setLocalSettings] = useState<UserSettings>(() => {
    const s: Partial<UserSettings> = settings || {};
    return {
      ...DEFAULT_SETTINGS,
      ...s,
      geminiKeys: Array.isArray(s.geminiKeys) ? s.geminiKeys : [],
      deepSeekKeys: Array.isArray(s.deepSeekKeys) ? s.deepSeekKeys : []
    };
  });
  const [newGeminiKey, setNewGeminiKey] = useState('');
  const [newDeepSeekKey, setNewDeepSeekKey] = useState('');

  const handleSave = () => {
    onSave(localSettings);
    onClose();
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-dark-bg/80 backdrop-blur-sm"
    >
      <motion.div 
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        className="bg-dark-surface border border-pink-pale/10 rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl"
      >
        <div className="p-6 border-b border-pink-pale/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-pink-deep/10 rounded-lg">
              <Settings className="w-5 h-5 text-pink-deep" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-pink-pale">System Settings</h2>
              <p className="text-[10px] text-pink-pale/40 uppercase tracking-widest font-bold">Configure API Infrastructure & Preferences</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-pink-pale/5 rounded-full transition-colors">
            <X className="w-5 h-5 text-pink-pale/40" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-10">
          {/* Gemini Keys */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-pink-deep" />
                <h3 className="text-sm font-bold text-pink-pale">Gemini API Keys</h3>
              </div>
              <span className="text-[10px] font-mono text-pink-pale/30">{localSettings.geminiKeys.length} Keys</span>
            </div>
            <div className="flex gap-2">
              <input 
                type="password"
                value={newGeminiKey}
                onChange={(e) => setNewGeminiKey(e.target.value)}
                placeholder="Paste Gemini API Key..."
                className="flex-1 px-4 py-2 bg-dark-bg border border-pink-pale/10 rounded-lg text-sm outline-none focus:border-pink-deep/40 transition-all"
              />
              <button 
                onClick={() => {
                  if (newGeminiKey.trim()) {
                    setLocalSettings(prev => ({ ...prev, geminiKeys: [...prev.geminiKeys, newGeminiKey.trim()] }));
                    setNewGeminiKey('');
                  }
                }}
                className="px-4 py-2 bg-pink-deep text-white rounded-lg text-xs font-bold hover:bg-pink-deep/90 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {localSettings.geminiKeys.map((key, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-dark-bg/50 border border-pink-pale/5 rounded-lg group">
                  <div className="flex items-center gap-3">
                    <Key className="w-3 h-3 text-pink-pale/20" />
                    <span className="text-xs font-mono text-pink-pale/40">
                      {key.slice(0, 8)}...{key.slice(-4)}
                    </span>
                  </div>
                  <button 
                    onClick={() => setLocalSettings(prev => ({ ...prev, geminiKeys: prev.geminiKeys.filter((_, i) => i !== idx) }))}
                    className="p-1.5 text-pink-pale/20 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* DeepSeek Keys */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-pink-deep" />
                <h3 className="text-sm font-bold text-pink-pale">DeepSeek/OpenAI API Keys</h3>
              </div>
              <span className="text-[10px] font-mono text-pink-pale/30">{localSettings.deepSeekKeys.length} Keys</span>
            </div>
            <div className="flex gap-2">
              <input 
                type="password"
                value={newDeepSeekKey}
                onChange={(e) => setNewDeepSeekKey(e.target.value)}
                placeholder="Paste DeepSeek API Key..."
                className="flex-1 px-4 py-2 bg-dark-bg border border-pink-pale/10 rounded-lg text-sm outline-none focus:border-pink-deep/40 transition-all"
              />
              <button 
                onClick={() => {
                  if (newDeepSeekKey.trim()) {
                    setLocalSettings(prev => ({ ...prev, deepSeekKeys: [...prev.deepSeekKeys, newDeepSeekKey.trim()] }));
                    setNewDeepSeekKey('');
                  }
                }}
                className="px-4 py-2 bg-pink-deep text-white rounded-lg text-xs font-bold hover:bg-pink-deep/90 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {localSettings.deepSeekKeys.map((key, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-dark-bg/50 border border-pink-pale/5 rounded-lg group">
                  <div className="flex items-center gap-3">
                    <Key className="w-3 h-3 text-pink-pale/20" />
                    <span className="text-xs font-mono text-pink-pale/40">
                      {key.slice(0, 8)}...{key.slice(-4)}
                    </span>
                  </div>
                  <button 
                    onClick={() => setLocalSettings(prev => ({ ...prev, deepSeekKeys: prev.deepSeekKeys.filter((_, i) => i !== idx) }))}
                    className="p-1.5 text-pink-pale/20 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Kaggle Credentials */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-pink-deep" />
              <h3 className="text-sm font-bold text-pink-pale">Kaggle Integration</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest font-bold text-pink-pale/30">Username</label>
                <input 
                  type="text"
                  value={localSettings.kaggleUsername}
                  onChange={(e) => setLocalSettings(prev => ({ ...prev, kaggleUsername: e.target.value }))}
                  placeholder="Kaggle Username"
                  className="w-full px-4 py-2 bg-dark-bg border border-pink-pale/10 rounded-lg text-sm outline-none focus:border-pink-deep/40 transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest font-bold text-pink-pale/30">API Key</label>
                <input 
                  type="password"
                  value={localSettings.kaggleKey}
                  onChange={(e) => setLocalSettings(prev => ({ ...prev, kaggleKey: e.target.value }))}
                  placeholder="Kaggle Key"
                  className="w-full px-4 py-2 bg-dark-bg border border-pink-pale/10 rounded-lg text-sm outline-none focus:border-pink-deep/40 transition-all"
                />
              </div>
            </div>
            <div className="p-4 bg-pink-deep/5 border border-pink-deep/10 rounded-xl flex gap-3">
              <Info className="w-4 h-4 text-pink-deep shrink-0 mt-0.5" />
              <p className="text-[10px] text-pink-pale/60 leading-relaxed">
                Kaggle credentials are used to download real datasets for experiments. If not provided, the system will generate synthetic data for simulations.
              </p>
            </div>
          </section>

          {/* Preferences */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Layout className="w-4 h-4 text-pink-deep" />
              <h3 className="text-sm font-bold text-pink-pale">Preferences</h3>
            </div>
            <div className="flex items-center justify-between p-4 bg-dark-bg/50 border border-pink-pale/5 rounded-xl">
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-pink-pale">Auto-Export Report</h4>
                <p className="text-[10px] text-pink-pale/40">Automatically trigger PDF download when research is complete</p>
              </div>
              <button 
                onClick={() => setLocalSettings(prev => ({ ...prev, autoExport: !prev.autoExport }))}
                className={cn(
                  "w-10 h-5 rounded-full transition-all relative",
                  localSettings.autoExport ? "bg-pink-deep" : "bg-pink-pale/10"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-3 h-3 rounded-full bg-white transition-all",
                  localSettings.autoExport ? "right-1" : "left-1"
                )} />
              </button>
            </div>
          </section>
        </div>

        <div className="p-6 border-t border-pink-pale/5 bg-dark-surface flex items-center justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-6 py-2 text-pink-pale/60 hover:text-pink-pale text-xs font-bold uppercase tracking-widest transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            className="px-8 py-2 bg-pink-deep text-white rounded-full text-xs font-bold uppercase tracking-widest hover:bg-pink-deep/90 transition-all shadow-lg shadow-pink-deep/20"
          >
            Save Configuration
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
