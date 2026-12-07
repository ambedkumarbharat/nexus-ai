import {
  Brain,
  Search,
  Globe,
  ShieldCheck,
  RefreshCw,
  BookOpen,
  ScanText,
  PenLine,
  Database,
  CheckCircle2,
  Circle,
  Loader2,
  AlertCircle,
  Clock
} from "lucide-react";

import type {
  ResearchStage
} from "../services/researchService";

import "./ResearchProgress.css";

interface ResearchProgressProps {
  stage: ResearchStage;
  elapsedTime: number;
  visitedStages: ResearchStage[];
}

const stages = [
  {
    id: "PLANNING",
    label: "Planning research",
    description: "Understanding your question and planning searches.",
    icon: Brain
  },
  {
    id: "SEARCHING",
    label: "Searching the web",
    description: "Discovering relevant information.",
    icon: Search
  },
  {
    id: "READING_SOURCES",
    label: "Reading sources",
    description: "Extracting content from selected websites.",
    icon: Globe
  },
  {
    id: "ANALYZING_EVIDENCE",
    label: "Analyzing evidence",
    description: "Extracting and validating research claims.",
    icon: ShieldCheck
  },
  {
    id: "FOLLOW_UP_RESEARCH",
    label: "Conducting follow-up research",
    description: "Investigating unanswered questions.",
    icon: RefreshCw
  },
  {
    id: "READING_ADDITIONAL_SOURCES",
    label: "Reading additional sources",
    description: "Collecting supplementary evidence.",
    icon: BookOpen
  },
  {
    id: "ANALYZING_ADDITIONAL_EVIDENCE",
    label: "Analyzing additional evidence",
    description: "Validating newly discovered information.",
    icon: ScanText
  },
  {
    id: "WRITING_REPORT",
    label: "Writing research report",
    description: "Preparing a structured report with citations.",
    icon: PenLine
  },
  {
    id: "SAVING_REPORT",
    label: "Saving report",
    description: "Storing your research securely.",
    icon: Database
  }
] as const;

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;

  return `${minutes}m ${remaining
    .toString()
    .padStart(2, "0")}s`;
}

export default function ResearchProgress({
  stage,
  elapsedTime,
  visitedStages
}: ResearchProgressProps) {

  const isCompleted = stage === "COMPLETED";
  const isFailed = stage === "FAILED";

  const currentIndex = stages.findIndex(
    item => item.id === stage
  );

  return (
    <div
      className="research-progress"
      aria-live="polite"
    >
      <div className="research-progress-header">

        <div className="research-progress-icon">
          <Globe size={23} />
        </div>

        <div className="research-progress-heading">

          <h3>Deep Research</h3>

          <p>
            {isCompleted
              ? "Research completed"
              : isFailed
                ? "Research failed"
                : "Research in progress..."}
          </p>

        </div>

        <div className="research-timer">
          <Clock size={14} />
          <span>
            {formatTime(elapsedTime)}
          </span>
        </div>

      </div>

      <div className="research-stage-list">

        {stages.map((item, index) => {

          const Icon = item.icon;

          const active = item.id === stage;

          const completed =
            !active &&
            visitedStages.includes(item.id);

          const notObserved =
            !active &&
            !completed &&
            (isCompleted ||
              (currentIndex >= 0 &&
                index < currentIndex));

          const state = active
            ? "active"
            : completed
              ? "completed"
              : notObserved
                ? "unobserved"
                : "pending";

          return (
            <div
              key={item.id}
              className={`research-stage ${state}`}
            >

              <div className="research-stage-icon">

                {completed ? (
                  <CheckCircle2 size={17} />
                ) : active ? (
                  <Loader2
                    size={17}
                    className="research-spin"
                  />
                ) : notObserved ? (
                  <Circle size={14} />
                ) : (
                  <Icon size={17} />
                )}

              </div>

              <div className="research-stage-content">

                <span>{item.label}</span>

                {active && (
                  <p>{item.description}</p>
                )}

                {notObserved && (
                  <small>Not observed</small>
                )}

              </div>

              {completed && (
                <CheckCircle2
                  size={14}
                  className="research-stage-check"
                />
              )}

            </div>
          );
        })}

      </div>

      {isCompleted && (
        <div className="research-success">
          <CheckCircle2 size={18} />
          <span>Your research report is ready.</span>
        </div>
      )}

      {isFailed && (
        <div className="research-failed">
          <AlertCircle size={18} />
          <span>
            Research could not be completed.
            Please try again.
          </span>
        </div>
      )}

      {!isCompleted && !isFailed && (
        <div className="research-progress-footer">
          <Loader2
            size={13}
            className="research-spin"
          />
          <span>
            Gathering and validating information
          </span>
        </div>
      )}

    </div>
  );
}