export interface CoachFeedbackRequest {
  employeeName: string;
  month: string;
  scores: {
    outputQuality: number;
    attendance: number;
    teamwork: number;
  };
  draftComment: string;
}

export interface CoachFeedbackResponse {
  rewrittenComment: string;
  coachingNote: string;
}

export interface GrowthSummaryResponse {
  headline: string;
  strengths: string[];
  focusAreas: string[];
  nextCheckInPrompt: string;
}
