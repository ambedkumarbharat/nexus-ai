export interface ResearchRequest {
  request_id: string;
  user_id: string;
  session_id: string;
  message: string;
}

export interface ResearchSource {
  source_id: string;
  title: string;
  url: string;
  domain: string;
  content_type: string;
  truncated: boolean;
}

export interface ResearchStats {
  research_rounds: number;
  total_search_calls: number;
  total_sources: number;
  cited_sources: number;
  validated_claims: number;
  used_claims: number;
  accepted_paragraphs: number;
  rejected_paragraphs: number;
  unresolved_gaps: number;
  budget_exhausted: boolean;
}

export type ResearchStage =
  | "PLANNING"
  | "SEARCHING"
  | "READING_SOURCES"
  | "ANALYZING_EVIDENCE"
  | "FOLLOW_UP_RESEARCH"
  | "READING_ADDITIONAL_SOURCES"
  | "ANALYZING_ADDITIONAL_EVIDENCE"
  | "WRITING_REPORT"
  | "SAVING_REPORT"
  | "COMPLETED"
  | "FAILED";

export interface ResearchResponse {
  success: boolean;
  request_id: string;
  report_id: string | null;
  mode: "deep_research";
  title: string;
  answer: string;
  model: string;
  saved: boolean;
  saved_at: string | null;
  sources: ResearchSource[];
  research_stats: ResearchStats;
  remaining_research_gaps: string[];
  status: string;
}

export interface ResearchStatus {
  success: boolean;
  request_id: string | null;
  status: "RUNNING" | "COMPLETED" | "FAILED" | null;
  stage: ResearchStage | null;
  report_id: string | null;
  created_at: string | null;
  updated_at: string | null;
  completed_at: string | null;
}

export interface ResearchStatusRequest {
  request_id: string;
  user_id: string;
  session_id: string;
}

// Start Deep Research

export async function startResearch(
  data: ResearchRequest,
  signal?: AbortSignal
): Promise<ResearchResponse> {

  const response = await fetch(
    "/api/nexus/research",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data),
      signal,
      cache: "no-store"
    }
  );

  const result = await response.json()
    .catch(() => null);

  if (!response.ok) {
    throw new Error(
      `Research API failed: ${response.status}`
    );
  }

  if (
    !result ||
    result.success !== true ||
    typeof result.answer !== "string"
  ) {
    throw new Error(
      "Unable to generate research report."
    );
  }

  if (result.request_id !== data.request_id) {
    throw new Error(
      "Research request ID mismatch."
    );
  }

  return result;
}

// Get current research progress

export async function getResearchStatus(
  data: ResearchStatusRequest,
  signal?: AbortSignal
): Promise<ResearchStatus> {

  const response = await fetch(
    "/api/nexus/research/status",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data),
      signal,
      cache: "no-store"
    }
  );

  const result = await response.json()
    .catch(() => null);

  if (!response.ok || !result) {
    throw new Error(
      "Unable to fetch research progress."
    );
  }

  if (
    result.success === true &&
    result.request_id !== data.request_id
  ) {
    throw new Error(
      "Research status request ID mismatch."
    );
  }

  return result;
}