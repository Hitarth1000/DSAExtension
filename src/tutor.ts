import { SessionRecap } from "./types/recap-types";
import type { TutorHint, TutorRequest , ProblemContext } from "./types/tutor-types";

export const getFakeTutorHint = (recap: SessionRecap): TutorHint => {
  const last_attempt_verdict = recap.attempts.at(-1)?.verdict;
  let tutor_hint: TutorHint = {
    stuck_type: "unknown",
    observation: "Solve the question.",
    hint: "Follow the UMPIRE method.",
    next_step: "Complete the current step fully before moving on.",
  };

  if (recap.attempts.length === 0) {
    tutor_hint = {
      stuck_type: "planning",
      observation: "No attempts yet.",
      hint: "Stop coding and develop your algorithm first.",
      next_step: "Write the brute force approach and one small example to test it against.",
    };
  } else if (last_attempt_verdict === "Runtime Error") {
    tutor_hint = {
      stuck_type: "debugging",
      observation: "Runtime Error.",
      hint: "Your code has a coding error.",
      next_step: "Trace the smallest input line by line and find the first line that can crash.",
    };
  } else if (last_attempt_verdict === "Wrong Answer") {
    tutor_hint = {
      stuck_type: "logic",
      observation: "Did not pass all test cases.",
      hint: "Your logic is flawed.",
      next_step: "Compare expected and actual output on the smallest failing case.",
    };
  } else if (last_attempt_verdict === "Time Limit Exceeded") {
    tutor_hint = {
      stuck_type: "complexity",
      observation: "Implementation is too slow.",
      hint: "There is likely a faster approach.",
      next_step: "Name the repeated work inside your loops.",
    };
  } else if (last_attempt_verdict === "Accepted") {
    tutor_hint = {
      stuck_type: "reflection",
      observation: "Solved the question.",
      hint: "Why does this work?",
      next_step: "Identify the pattern in your question and solution, plus its time and space complexity.",
    };
  }
  return tutor_hint;
}

export const buildTutorRequest = (problem_context: ProblemContext, recap: SessionRecap) : TutorRequest | null => {
  if(problem_context.slug !== recap.slug){
    return null;
  }
  const tutor_request: TutorRequest = {
    problem_context: problem_context,
    recap: recap
  }
  return tutor_request
}

export const getBackendTutorHint = async (tutor_request: TutorRequest) : Promise<TutorHint | null> => {
  try{
    const response = await fetch("http://127.0.0.1:8000/hint", {
      method: "POST",
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(tutor_request),
    })
    if(!response.ok){
      return null;
    }
    const tutor_hint = await response.json() as Partial<TutorHint> | null
    if(tutor_hint !== null &&
      typeof tutor_hint === "object" &&
      typeof tutor_hint.stuck_type === "string" &&
      typeof tutor_hint.observation === "string" &&
      typeof tutor_hint.hint === "string" &&
      typeof tutor_hint.next_step === "string"
    ) {
      return tutor_hint as TutorHint;
    }
    return null;
  }catch{
    return null;
  }
} 