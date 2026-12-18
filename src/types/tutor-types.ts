import { SessionRecap } from "./recap-types";

export type TutorHint = {
  stuck_type : string,
  observation: string,
  hint: string,
  next_step: string,
};

export type ProblemContext = {
  slug: string,
  title: string,
  statement: string,
  language: string | null,
}

export type TutorRequest = {
  problem_context: ProblemContext,
  recap: SessionRecap
}