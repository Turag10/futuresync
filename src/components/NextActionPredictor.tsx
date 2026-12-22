import { useState, useEffect, useRef, useMemo } from "react";
import {
  Sparkles,
  Zap,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  RefreshCw,
  Clock,
  CheckCircle,
  BookOpen,
  Dumbbell,
  Wallet,
  CheckSquare,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTwin } from "../context/TwinContext";
import { predictNextAction, checkBackendHealth, type AIPrediction } from "../lib/api";

type EnergyLevel = "high" | "balanced" | "low";

interface ActionItem {
  id: string;
  title: string;
  category: "study" | "fitness" | "finance" | "task";
  durationMinutes: number;
  impact: string;
  reason: string;
  icon: typeof BookOpen;
  link: string;
}

const CATEGORY_META: Record<
  ActionItem["category"],
  { icon: typeof BookOpen; link: string }
> = {
  study: { icon: BookOpen, link: "/study" },
  fitness: { icon: Dumbbell, link: "/fitness" },
  finance: { icon: Wallet, link: "/finances" },
  task: { icon: CheckSquare, link: "/tasks" },
};

export default function NextActionPredictor() {
  const { data, metrics, apiContext, setEnergy, completeFocusSprint } = useTwin();
  const energy: EnergyLevel = metrics.energyBand;

  const [actionIndex, setActionIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [aiPrediction, setAiPrediction] = useState<AIPrediction | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Timer State
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(25 * 60);
  const [initialDuration, setInitialDuration] = useState(25 * 60);
  const [isCompleted, setIsCompleted] = useState(false);

  // Ambient Sound State
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Clock tick
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Dynamically build priority action candidates from live Twin state
  const dynamicActions = useMemo<ActionItem[]>(() => {
    const pendingTask = data.tasks.find((t) => !t.completed);
    const dueTopic =
      data.studyTopics.find((t) => t.reviewDue === "Today") || data.studyTopics[0];
    const topGoal = data.goals[0];

    if (energy === "high") {
      return [
        dueTopic
          ? {
              id: `dyn-study-${dueTopic.id}`,
              title: `Deep Study Sprint: ${dueTopic.title}`,
              category: "study",
              durationMinutes: 30,
              impact: "+20 FutureSync XP",
              reason: `Peak ${data.energy}% energy detected. ${
                dueTopic.reviewDue === "Today"
                  ? "Spaced repetition is due today"
                  : `Currently at ${dueTopic.progress}% mastery`
              } — ideal for high-focus absorption.`,
              icon: BookOpen,
              link: "/study",
            }
          : {
              id: "dyn-study-fallback",
              title: "Deep Code Sprint: Architecture & Problem Solving",
              category: "study",
              durationMinutes: 30,
              impact: "+20 FutureSync XP",
              reason: `Peak ${data.energy}% bio-energy window. Ideal for demanding technical study.`,
              icon: BookOpen,
              link: "/study",
            },
        pendingTask
          ? {
              id: `dyn-task-${pendingTask.id}`,
              title: `Priority Task: ${pendingTask.title}`,
              category: "task",
              durationMinutes: 25,
              impact: "+15 Task Momentum",
              reason: `You have ${metrics.pendingTasks} open task${
                metrics.pendingTasks === 1 ? "" : "s"
              } supporting your "${topGoal?.title ?? "active"}" goal. Knocking this out lifts your daily score.`,
              icon: CheckSquare,
              link: "/tasks",
            }
          : {
              id: "dyn-fitness-high",
              title: "High-Intensity Fitness: Core & Cardio Burst",
              category: "fitness",
              durationMinutes: 25,
              impact: "+25 Physical Energy",
              reason: `All tasks cleared and bio-energy is ${data.energy}%. Elevate neuroplasticity with an intense session.`,
              icon: Dumbbell,
              link: "/fitness",
            },
        {
          id: "dyn-fitness-cardio",
          title: "Athletic Output: 25m Strength or Tempo Run",
          category: "fitness",
          durationMinutes: 25,
          impact: "+25 Physical Energy",
          reason: `With ${data.sleep}h sleep and ${data.energy}% readiness, physical training compounds cognitive stamina.`,
          icon: Dumbbell,
          link: "/fitness",
        },
      ];
    }

    if (energy === "balanced") {
      return [
        pendingTask
          ? {
              id: `bal-task-${pendingTask.id}`,
              title: `Complete Task: ${pendingTask.title}`,
              category: "task",
              durationMinutes: 20,
              impact: "+15 Productivity Points",
              reason: `Balanced ${data.energy}% energy is great for steady execution. ${
                metrics.pendingTasks
              } pending task${metrics.pendingTasks === 1 ? "" : "s"} remaining today.`,
              icon: CheckSquare,
              link: "/tasks",
            }
          : {
              id: "bal-study-fallback",
              title: `Review Topic: ${dueTopic?.title ?? "Core Concepts"}`,
              category: "study",
              durationMinutes: 20,
              impact: "+15 Knowledge Retention",
              reason: `Balanced ${data.energy}% energy. Active recall strengthens retention with moderate effort.`,
              icon: BookOpen,
              link: "/study",
            },
        {
          id: "bal-finance",
          title: "Smart Audit: Check Runway & Weekly Spend",
          category: "finance",
          durationMinutes: 15,
          impact: `${metrics.runwayMonths} mo Runway`,
          reason: `Liquid cushion is $${data.savings.toLocaleString()} across ${
            data.expenses.length
          } logged expenses. Review spending alignment in 15 mins.`,
          icon: Wallet,
          link: "/finances",
        },
        {
          id: "bal-study",
          title: `Active Recall: ${dueTopic?.title ?? "Spaced Repetition"}`,
          category: "study",
          durationMinutes: 20,
          impact: "+15 Knowledge Retention",
          reason: `Currently at ${metrics.avgStudyMastery}% average mastery across ${data.studyTopics.length} topics.`,
          icon: BookOpen,
          link: "/study",
        },
      ];
    }

    return [
      {
        id: "low-recovery",
        title: "Mobility Stretch & Hydration Recovery",
        category: "fitness",
        durationMinutes: 10,
        impact: "+10 Energy Restore",
        reason: `Low bio-energy (${data.energy}%, ${data.sleep}h sleep). Heavy cognitive tasks throttled to prevent burnout.`,
        icon: Dumbbell,
        link: "/fitness",
      },
      {
        id: "low-study",
        title: `Light Micro-Review: ${dueTopic?.title ?? "Engineering Notes"}`,
        category: "study",
        durationMinutes: 10,
        impact: "+8 Streak Protection",
        reason: `Low-friction 10-minute review protects your ${metrics.topStreak}-day habit streak without strain.`,
        icon: BookOpen,
        link: "/study",
      },
      {
        id: "low-finance",
        title: "Log Daily Finances & Reset Tomorrow's Plan",
        category: "finance",
        durationMinutes: 5,
        impact: "+5 Mental Clarity",
        reason: `Closing open loops with a quick $${data.monthlyBurn}/mo budget check sets up restorative rest.`,
        icon: Wallet,
        link: "/finances",
      },
    ];
  }, [energy, data, metrics]);

  const currentAction: ActionItem = useMemo(() => {
    if (aiPrediction) {
      const meta = CATEGORY_META[aiPrediction.category] || CATEGORY_META.task;
      return {
        id: `ai-${aiPrediction.title}`,
        title: aiPrediction.title,
        category: aiPrediction.category,
        durationMinutes: aiPrediction.durationMinutes || 25,
        impact: aiPrediction.impact || "+20 FutureSync XP",
        reason: aiPrediction.reason,
        icon: meta.icon,
        link: meta.link,
      };
    }
    return dynamicActions[actionIndex % dynamicActions.length];
  }, [aiPrediction, dynamicActions, actionIndex]);

  const handleAiPredict = async () => {
    setAiLoading(true);
    const pred = await predictNextAction(apiContext);
    if (pred) {
      setAiPrediction(pred);
    } else {
      setAiPrediction(null);
      setActionIndex((prev) => prev + 1);
    }
    setAiLoading(false);
  };

  // Update timer duration when action changes
  useEffect(() => {
    const durationSec = currentAction.durationMinutes * 60;
    setInitialDuration(durationSec);
    setSecondsRemaining(durationSec);
    setIsTimerRunning(false);
    setIsCompleted(false);
  }, [currentAction.id, currentAction.durationMinutes]);

  // Focus Countdown
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isTimerRunning && secondsRemaining > 0) {
      interval = setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            setIsTimerRunning(false);
            setIsCompleted(true);
            stopAmbientSound();
            completeFocusSprint(currentAction.category, currentAction.durationMinutes);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [
    isTimerRunning,
    secondsRemaining,
    currentAction.category,
    currentAction.durationMinutes,
    completeFocusSprint,
  ]);

  // Circadian Phase Calculation
  const hours = currentTime.getHours();
  let circadianPhase = "Deep Recovery & Night Reset";
  let circadianTag = "🌙 Rest Phase";
  if (hours >= 6 && hours < 9) {
    circadianPhase = "Morning Priming & Focus Setup";
    circadianTag = "🌅 Priming Phase";
  } else if (hours >= 9 && hours < 13) {
    circadianPhase = "Peak Cognitive Deep Work Window";
    circadianTag = "⚡ Deep Work Zone";
  } else if (hours >= 13 && hours < 17) {
    circadianPhase = "Tactical Execution & Sprint Window";
    circadianTag = "🔨 Execution Phase";
  } else if (hours >= 17 && hours < 21) {
    circadianPhase = "Physical Activation & Knowledge Consolidation";
    circadianTag = "🏃 Activation Phase";
  } else if (hours >= 21 && hours < 24) {
    circadianPhase = "Wind-Down & Tomorrow Planning";
    circadianTag = "✨ Consolidation Phase";
  }

  // Web Audio API ambient brown noise generator
  const toggleAmbientSound = () => {
    if (soundEnabled) {
      stopAmbientSound();
      setSoundEnabled(false);
    } else {
      startAmbientSound();
      setSoundEnabled(true);
    }
  };

  const startAmbientSound = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const dataBuf = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        dataBuf[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = dataBuf[i];
        dataBuf[i] *= 3.5;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 350;

      const gain = ctx.createGain();
      gain.gain.value = 0.06;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start();
      noiseSourceRef.current = noise;
    } catch {
      // Audio fallback graceful ignore
    }
  };

  const stopAmbientSound = () => {
    if (noiseSourceRef.current) {
      try {
        noiseSourceRef.current.stop();
        noiseSourceRef.current.disconnect();
      } catch {
        // Safe ignore
      }
      noiseSourceRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopAmbientSound();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const [hasGemini, setHasGemini] = useState(false);

  useEffect(() => {
    let active = true;
    checkBackendHealth().then((health) => {
      if (active) setHasGemini(health.aiConnected);
    });
    return () => {
      active = false;
    };
  }, []);

  const progressPct = ((initialDuration - secondsRemaining) / initialDuration) * 100;
  const CategoryIcon = currentAction.icon;

  return (
    <div className="next-action-card">
      {/* Top Chrono-Circadian Bar */}
      <div className="chrono-bar">
        <div className="chrono-live">
          <span className="live-pulse" />
          <Clock size={14} />
          <strong>
            {currentTime.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </strong>
          <span className="chrono-badge">{circadianTag}</span>
        </div>
        <div className="chrono-phase-desc">{circadianPhase}</div>
      </div>

      {/* Energy Level Selector — synced with Fitness Bio-Energy */}
      <div className="energy-selector-row">
        <span className="energy-label">
          <Zap size={14} /> Digital Twin Energy ({data.energy}%):
        </span>
        <div className="energy-pills">
          <button
            className={`energy-pill ${energy === "high" ? "active high" : ""}`}
            onClick={() => {
              setEnergy(90);
              setAiPrediction(null);
              setActionIndex(0);
            }}
          >
            ⚡ High Focus (75-100%)
          </button>
          <button
            className={`energy-pill ${energy === "balanced" ? "active balanced" : ""}`}
            onClick={() => {
              setEnergy(65);
              setAiPrediction(null);
              setActionIndex(0);
            }}
          >
            🔋 Balanced (50-74%)
          </button>
          <button
            className={`energy-pill ${energy === "low" ? "active low" : ""}`}
            onClick={() => {
              setEnergy(35);
              setAiPrediction(null);
              setActionIndex(0);
            }}
          >
            🌙 Recovery (&lt;50%)
          </button>
        </div>
      </div>

      {/* Main Prediction Body */}
      <div className="prediction-main">
        <div className="prediction-header">
          <div className="prediction-eyebrow">
            <Sparkles size={14} className="sparkle-icon" />
            <span>
              {aiPrediction
                ? "GEMINI LIVE PREDICTION • PERSONALIZED NEXT MOVE"
                : "TWIN BRAIN PREDICTION • WHAT TO DO NEXT"}
            </span>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            {hasGemini && (
              <button
                className="recalc-btn"
                onClick={handleAiPredict}
                disabled={aiLoading}
                title="Ask Gemini AI to predict based on your live Twin state"
              >
                <Sparkles size={13} />
                <span>{aiLoading ? "Predicting..." : "AI Predict"}</span>
              </button>
            )}
            <button
              className="recalc-btn"
              onClick={() => {
                setAiPrediction(null);
                setActionIndex((prev) => prev + 1);
              }}
              title="Cycle next recommended action"
            >
              <RefreshCw size={13} />
              <span>Alternate</span>
            </button>
          </div>
        </div>

        <div className="action-details">
          <div className="action-icon-box">
            <CategoryIcon size={24} />
          </div>

          <div className="action-text-content">
            <div className="action-meta">
              <span className={`category-tag ${currentAction.category}`}>
                {currentAction.category.toUpperCase()}
              </span>
              <span className="duration-tag">
                ⏱ {currentAction.durationMinutes} Mins
              </span>
              <span className="impact-tag">{currentAction.impact}</span>
            </div>

            <h3 className="action-title">{currentAction.title}</h3>
            <p className="action-reason">{currentAction.reason}</p>
          </div>
        </div>

        {/* Live Focus Sprint Mode */}
        <div className="focus-hud">
          <div className="focus-timer-display">
            <div className="timer-digits">{formatTime(secondsRemaining)}</div>
            <div className="timer-progress-track">
              <div
                className="timer-progress-bar"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="focus-controls">
            {!isCompleted ? (
              <>
                <button
                  className="gradient-btn focus-action-btn"
                  onClick={() => setIsTimerRunning(!isTimerRunning)}
                >
                  {isTimerRunning ? (
                    <>
                      <Pause size={16} /> Pause Sprint
                    </>
                  ) : (
                    <>
                      <Play size={16} /> Start Focus Sprint
                    </>
                  )}
                </button>

                <button
                  className="icon-ghost-btn"
                  onClick={() => {
                    setIsTimerRunning(false);
                    setSecondsRemaining(initialDuration);
                  }}
                  title="Reset Timer"
                >
                  <RotateCcw size={16} />
                </button>

                <button
                  className={`icon-ghost-btn ${soundEnabled ? "sound-active" : ""}`}
                  onClick={toggleAmbientSound}
                  title={soundEnabled ? "Mute Ambient Focus Sound" : "Enable Ambient Focus Sound"}
                >
                  {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
              </>
            ) : (
              <div className="completed-banner">
                <CheckCircle size={18} />
                <span>Sprint Finished! Digital Twin Synchronized (+20 XP)</span>
              </div>
            )}

            <Link to={currentAction.link} className="ghost-btn deep-dive-btn">
              Open Module <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
