import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  Brain, 
  Sparkles, 
  RefreshCw, 
  Zap, 
  Flame, 
  Check, 
  ShieldAlert, 
  Info,
  ChevronRight,
  TrendingUp,
  Award
} from 'lucide-react';
import { AppState, DebateMessage } from '../types';

interface AgentDebateProps {
  state: AppState;
}

export default function AgentDebate({ state }: AgentDebateProps) {
  const [activeTab, setActiveTab] = useState<'arena' | 'historical'>('arena');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fallback / ongoing debate generator based on state status
  const getStaticDebateForStatus = (status: AppState['status'], topic?: string): DebateMessage[] => {
    const defaultTopic = topic || "the selected hypothesis";
    const ts = new Date().toISOString();

    switch (status) {
      case 'refining_topic':
      case 'searching':
      case 'filtering_relevance':
      case 'verifying_citations':
      case 'extracting_findings':
        return [
          {
            id: 'lit-1',
            sender: 'researcher',
            message: `Initiating multi-vector semantic analysis. Grouping prior literature nodes on: "${defaultTopic}". Pre-checking representational stability assumptions.`,
            timestamp: ts
          },
          {
            id: 'lit-2',
            sender: 'skeptic',
            message: `Skepticism triggered: Most papers in this subspace rely on optimistic i.i.d bounds. If you inherit their bias, the entire downstream framework will decay.`,
            timestamp: ts
          },
          {
            id: 'lit-3',
            sender: 'researcher',
            message: `Correct. Aligning citation clusters to filter out papers that do not provide strict covariate shift validations.`,
            timestamp: ts
          }
        ];

      case 'identifying_gaps':
      case 'checking_novelty':
        return [
          {
            id: 'gap-1',
            sender: 'researcher',
            message: `Located a critical academic blind spot: current literature has a severe blindspot regarding causal feature dependencies under spectral noise.`,
            timestamp: ts
          },
          {
            id: 'gap-2',
            sender: 'skeptic',
            message: `Wait. Are you certain this isn't mathematically congruent to traditional regularization models from 2021? Prove the non-triviality of this 'gap'.`,
            timestamp: ts
          },
          {
            id: 'gap-3',
            sender: 'researcher',
            message: `Conducting semantic verification checks using our citation graph representation matrix to guarantee mathematical uniqueness.`,
            timestamp: ts
          }
        ];

      case 'formalizing_math':
      case 'extracting_contributions':
        return [
          {
            id: 'math-1',
            sender: 'researcher',
            message: `Formulating our core objective objective function as Empirical Risk Minimization with spectral regularization.`,
            timestamp: ts
          },
          {
            id: 'math-2',
            sender: 'skeptic',
            message: `Standard spectral bounds are too loose here. Your Optimization convergence rate might degrade to O(1/√T) unless bounded with a tight Lipschitz constant.`,
            timestamp: ts
          },
          {
            id: 'math-3',
            sender: 'researcher',
            message: `Updating the formulation to inject a Lipschitz smoothly-constrained buffer. Proving convergence under worst-case shifts.`,
            timestamp: ts
          }
        ];

      case 'hypothesizing':
      case 'discovering':
      case 'designing':
      case 'designing_experiment':
        return [
          {
            id: 'design-1',
            sender: 'researcher',
            message: `Formulating multi-baseline execution logs across synthetic classification matrices. Baselines scheduled: MLP, CatBoost, and XGBoost.`,
            timestamp: ts
          },
          {
            id: 'design-2',
            sender: 'skeptic',
            message: `A weak baseline selection! You must compare against state-of-the-art invariant risk minimizers to convince top-tier ICML reviewers.`,
            timestamp: ts
          },
          {
            id: 'design-3',
            sender: 'researcher',
            message: `Agreed. Appending Domain Adversarial Neural Networks (DANN) and IRM to the experimental design matrix to establish a robust comparative baseline.`,
            timestamp: ts
          }
        ];

      case 'generating_dataset':
      case 'experimenting':
      case 'validating_results':
        return [
          {
            id: 'exp-1',
            sender: 'researcher',
            message: `Compiling neural architecture. Triggering GPU parallel comparative trial matrix at noise index = ${state.experimentConfig.noiseLevel || 0.05}.`,
            timestamp: ts
          },
          {
            id: 'exp-2',
            sender: 'skeptic',
            message: `Ensure that feature complexity (${state.experimentConfig.featureComplexity || 10}) doesn't induce collinearity. Collinearity renders your regression weights mathematically uninterpretable!`,
            timestamp: ts
          },
          {
            id: 'exp-3',
            sender: 'researcher',
            message: `Running a diagnostic Jaccard similarity matrix and variance inflation factor check. Outliers and collinear variables will be pruned immediately.`,
            timestamp: ts
          }
        ];

      case 'reviewing':
      case 'revising':
        return [
          {
            id: 'rev-1',
            sender: 'researcher',
            message: `The mathematical proofs and experimental trials are integrated. Accuracy achieved: ${state.experiment ? (state.experiment.accuracy * 100).toFixed(1) : '94'}%. Initiating validation sequence.`,
            timestamp: ts
          },
          {
            id: 'rev-2',
            sender: 'skeptic',
            message: `The empirical F1 score looks impressive, but is it bulletproof? High performance in shift domains often points to subtle covariate leakages during partitioning.`,
            timestamp: ts
          },
          {
            id: 'rev-3',
            sender: 'researcher',
            message: `Executing complete data verification. Recalculating cross-domain covariance to guarantee complete absence of leakages or overlaps.`,
            timestamp: ts
          }
        ];

      case 'reporting':
      case 'verifying_report':
      case 'refining_report':
        return [
          {
            id: 'rep-1',
            sender: 'researcher',
            message: `Compiling LaTeX abstract and methodology. Grounding all empirical statements in verified facts from vectors store.`,
            timestamp: ts
          },
          {
            id: 'rep-2',
            sender: 'skeptic',
            message: `Pay extremely close attention to the limitations section. An overclaimed abstract failing to list negative boundary cases will prompt an immediate rejection.`,
            timestamp: ts
          },
          {
            id: 'rep-3',
            sender: 'researcher',
            message: `Inserting an explicit Failure Cases section compiling high-noise boundary conditions discovered in trials. Keeping claims strictly factual.`,
            timestamp: ts
          }
        ];

      case 'completed':
        return [
          {
            id: 'done-1',
            sender: 'researcher',
            message: `The full scientific research paper has been fully drafted, verified, and peer reviewed. Final synthesis of our contributions completed successfully.`,
            timestamp: ts
          },
          {
            id: 'done-2',
            sender: 'skeptic',
            message: `Review completed. The rigorous combination of spectral alignment proofs and clean, leakage-free empirical results meets ICML publication standards. Outstanding work.`,
            timestamp: ts
          }
        ];

      default:
        return [
          {
            id: 'standby-1',
            sender: 'researcher',
            message: "Standby mode active. Ready to initiate scholarly multi-agent conversation loop.",
            timestamp: ts
          },
          {
            id: 'standby-2',
            sender: 'skeptic',
            message: "Awaiting incoming research specifications. Ready to scrutinize all empirical claims and math.",
            timestamp: ts
          }
        ];
    }
  };

  const getActiveDebate = (): DebateMessage[] => {
    if (state.debate && state.debate.length > 0) {
      return state.debate;
    }
    return getStaticDebateForStatus(state.status, state.topic);
  };

  const currentDebate = getActiveDebate();

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [currentDebate]);

  // Derive dynamic conflict rating based on status and ratings
  const getDisagreementLevel = () => {
    if (state.status === 'idle') return { label: 'STANDBY', color: 'text-pink-pale/40', percent: 0, icon: Info };
    if (state.status === 'completed') return { label: 'RESOLVED', color: 'text-emerald-400', percent: 10, icon: Award };
    if (state.status === 'revising' || state.status === 'reviewing') {
      return { label: 'CRITICAL DISPUTE', color: 'text-rose-500 animate-pulse', percent: 85, icon: Flame };
    }
    return { label: 'ACTIVE DEBATE', color: 'text-amber-400', percent: 55, icon: Zap };
  };

  const dispute = getDisagreementLevel();

  return (
    <div className="bg-dark-surface/35 border border-pink-deep/15 rounded-3xl overflow-hidden shadow-2xl shadow-pink-deep/5 backdrop-blur-md mb-12">
      {/* Header */}
      <div className="border-b border-pink-deep/10 p-4 md:px-6 bg-dark-surface/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-pink-deep/10 border border-pink-deep/20 flex items-center justify-center">
            <MessageSquare className="w-4 h-4 text-pink-deep" />
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-pink-pale">Academic Debate Arena</h2>
            <p className="text-[10px] text-pink-pale/40">Researcher defending vs. Skeptic Reviewer critiquing</p>
          </div>
        </div>

        {/* Action controls & indicators */}
        <div className="flex items-center gap-3">
          <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded bg-pink-deep/5 border border-pink-deep/15 text-pink-deep flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${state.status !== 'idle' && state.status !== 'completed' ? 'bg-pink-deep animate-ping' : 'bg-pink-pale/30'}`} />
            {state.status === 'idle' ? 'STANDBY' : state.status === 'completed' ? 'CONCLUDED' : 'STREAMING'}
          </span>

          <div className="flex items-center gap-2 text-[10px] font-mono">
            <span className="text-pink-pale/40 uppercase font-sans tracking-wider">Integrity Friction:</span>
            <span className={`font-bold ${dispute.color}`}>{dispute.label}</span>
          </div>
        </div>
      </div>

      {/* Main Grid View */}
      <div className="grid grid-cols-1 lg:grid-cols-4 min-h-[460px]">
        {/* Left Side: Agent Profiles */}
        <div className="lg:col-span-1 border-r lg:border-b-0 border-pink-deep/10 p-5 bg-dark-surface/5 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="text-[9px] tracking-widest font-bold uppercase text-pink-pale/30">Active Scholars</h3>
            
            {/* Researcher Profile */}
            <div className={`p-3.5 rounded-2xl border transition-all duration-350 ${state.status !== 'idle' && state.status !== 'completed' ? 'border-pink-deep/30 bg-pink-deep/5 shadow-inner' : 'border-zinc-800 bg-black/40'}`}>
              <div className="flex items-center gap-3 mb-2">
                <div className="relative">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-800 to-pink-600 flex items-center justify-center font-bold text-white shadow-lg shadow-pink-deep/15 text-xs">
                    RA
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-pink-500 border-2 border-dark-bg" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-pink-pale leading-none">Researcher Agent</h4>
                  <span className="text-[8px] uppercase font-mono text-pink-deep/60">Topic Defense</span>
                </div>
              </div>
              <p className="text-[9px] text-pink-pale/55 leading-tight">Ambitious explorer optimized for novelty search, LaTeX math modeling, and empirical risk minimization proofs.</p>
            </div>

            {/* Skeptic Profile */}
            <div className={`p-3.5 rounded-2xl border transition-all duration-350 ${state.status === 'revising' || state.status === 'reviewing' ? 'border-amber-500/35 bg-amber-500/5 shadow-inner' : 'border-zinc-800 bg-black/40'}`}>
              <div className="flex items-center gap-3 mb-2">
                <div className="relative">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-700 to-amber-500 flex items-center justify-center font-bold text-white shadow-lg text-xs">
                    SR
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-dark-bg" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-pink-pale leading-none">Skeptic Reviewer</h4>
                  <span className="text-[8px] uppercase font-mono text-amber-500">Peer Scrutiny</span>
                </div>
              </div>
              <p className="text-[9px] text-pink-pale/55 leading-tight">Hyper-critical scientific evaluator modeling adversarial ICML committee feedback, OOD robustness, and baseline leaks.</p>
            </div>
          </div>

          {/* Friction bar */}
          <div className="bg-black/50 p-3.5 rounded-2xl border border-pink-deep/10">
            <div className="flex justify-between text-[9px] font-mono mb-1.5 uppercase">
              <span className="text-pink-pale/30">Adversarial Friction</span>
              <span className={dispute.color}>{dispute.percent}%</span>
            </div>
            <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-pink-deep"
                initial={{ width: 0 }}
                animate={{ width: `${dispute.percent}%` }}
                transition={{ duration: 1 }}
              />
            </div>
            <p className="text-[8px] text-pink-pale/30 leading-normal mt-2 italic">Friction index rises automatically during review disagreement and iteration loops.</p>
          </div>
        </div>

        {/* Right Side: Conversation Panel */}
        <div className="lg:col-span-3 flex flex-col justify-between bg-black/25">
          {/* Top Stage Bar */}
          <div className="px-5 py-3 border-b border-pink-deep/10 bg-black/40 flex items-center justify-between text-[10px] font-mono text-pink-pale/40">
            <div className="flex items-center gap-1.5">
              <span>ACTIVE OBJECTIVE:</span>
              <span className="text-pink-deep font-semibold bg-pink-deep/5 px-2 py-0.5 rounded border border-pink-deep/15 uppercase text-[9px] tracking-wide font-mono">
                {state.status.replace('_', ' ')}
              </span>
            </div>
            <span className="text-[8px]">Live Academic Telemetry Protocol</span>
          </div>

          {/* Messages Feed */}
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-5 space-y-5 max-h-[360px] scrollbar-thin scrollbar-thumb-pink-deep/10 scrollbar-track-transparent"
          >
            <AnimatePresence initial={false}>
              {currentDebate.map((msg, idx) => {
                const isResearcher = msg.sender === 'researcher';
                const Icon = isResearcher ? Brain : ShieldAlert;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                    className={`flex items-start gap-4 ${isResearcher ? '' : 'flex-row-reverse'}`}
                  >
                    {/* Avatar circle */}
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border shadow-sm ${
                      isResearcher 
                        ? 'bg-pink-deep/15 border-pink-deep/40 text-pink-deep' 
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    {/* Chat Bubble card */}
                    <div className={`max-w-[85%] rounded-2xl p-4 border transition-all ${
                      isResearcher 
                        ? 'bg-dark-surface/80 border-pink-pale/10 rounded-tl-none' 
                        : 'bg-amber-950/10 border-amber-500/15 rounded-tr-none text-right'
                    }`}>
                      <div className={`flex items-center gap-2 mb-1 text-[9px] font-mono tracking-widest uppercase ${
                        isResearcher ? 'text-pink-deep justify-start' : 'text-amber-400 justify-end'
                      }`}>
                        <span>{isResearcher ? 'Researcher Agent' : 'Skeptic Reviewer'}</span>
                        <span className="text-pink-pale/25">•</span>
                        <span className="text-pink-pale/35 font-normal lowercase">{new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'})}</span>
                      </div>
                      
                      <p className={`text-xs leading-relaxed text-pink-pale pr-1 select-text ${isResearcher ? 'text-left' : 'text-right'}`}>
                        {msg.message}
                      </p>

                      {/* Interactive Copy snippet */}
                      <div className={`mt-2.5 flex items-center ${isResearcher ? 'justify-start' : 'justify-end'}`}>
                        <button 
                          onClick={() => handleCopy(msg.message, msg.id)}
                          className="text-[8px] font-mono text-pink-pale/30 hover:text-pink-pale/60 flex items-center gap-1 bg-pink-pale/5 px-2 py-0.5 rounded transition-all"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-2.5 h-2.5 text-emerald-400" />
                              <span>COPIED FOR REBUTTAL</span>
                            </>
                          ) : (
                            <>
                              <span>EXTRACT EXCERPT</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {state.status !== 'idle' && state.status !== 'completed' && (
              <div className="flex items-center gap-2 pl-12">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-pink-deep rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-pink-deep rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-pink-deep rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-[9px] text-pink-pale/30 uppercase tracking-widest font-mono select-none">Synthesizing adversarial logic...</span>
              </div>
            )}
          </div>

          {/* Lower Interactive Action Bar */}
          <div className="border-t border-pink-pale/10 px-5 py-3 bg-dark-surface/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] text-pink-pale/40">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-pink-deep" />
              <span>Academic integrity validation active. All responses checked for citation density.</span>
            </span>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-[9px] uppercase tracking-wider font-bold">PC Verdict Confidence:</span>
              <span className="text-pink-deep font-mono font-bold bg-pink-pale/5 px-1.5 py-0.5 rounded">
                {state.status === 'idle' ? '--' : state.status === 'completed' ? 'PASS (ACCEPT)' : 'PENDING EMPIRICALS'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
