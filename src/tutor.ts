import {AttemptRecap, PendingAttempt, SessionRecap} from "./types/recap-types";
import type { TutorHint, TutorRequest , ProblemContext} from "./types/tutor-types";

export const getFakeTutorHint = (recap: SessionRecap) : TutorHint => {
  const last_attempt_verdict = recap.attempts[recap.attempts.length-1]?.verdict
  let tutor_hint : TutorHint = {
      stuck_type: "unknown",
      observation: "solve the question",
      hint: "follow the UMPIRE method",
      next_step: "Complete the current step fully beofre moving on",
    }
  if(recap.attempts.length === 0){
    tutor_hint = {
      stuck_type: "planning",
      observation: "No attempts yet",
      hint: "Stop coding and develop you algorithm first",
      next_step: "Write the brute force approach and one small example to test the approach against",
    }
  }else if (last_attempt_verdict === "Runtime Error"){
    tutor_hint = {
      stuck_type: "debugging",
      observation: "Run time error",
      hint: "Your code has a coding error",
      next_step: "Trace smallest input line by line and find first line that can crash",
    }
  }else if(last_attempt_verdict === "Wrong Answer"){
    tutor_hint = {
      stuck_type: "logic or edge-case",
      observation: "did not pass all test cases",
      hint: "your logic is falwed",
      next_step: "compare expected and actual output on smallest failing case.",
    }
  }else if(last_attempt_verdict === "Time Limit Exceeded"){
    tutor_hint = {
      stuck_type: "time limit reached",
      observation: "implimentatin is too slow",
      hint: "There is surely a faster approach",
      next_step: "Name repeated work inside loops.",
    }
  }else if(last_attempt_verdict === "Accepted"){
    tutor_hint = {
      stuck_type: "Reflection",
      observation: "Solved question",
      hint: "why does this work",
      next_step: "identify the pattern of you question and solution as well as time/space complexity",
    }
  }
  return tutor_hint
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
    const res = await fetch("http://127.0.0.1:8000/hint", {
      method: "POST",
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(tutor_request),
    })
    if(res.ok === false){
      return null;
    }
    const tutor_hint = await res.json() as Partial<TutorHint> | null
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