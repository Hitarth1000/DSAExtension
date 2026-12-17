import {AttemptRecap, PendingAttempt, SessionRecap} from "./types/recap-types";
import type { TutorHint } from "./types/tutor-types";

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