import type { TraceEvent } from "./messages";
import { buildSessionRecap, getLatestSessionEvents, SessionRecap } from "./recap";
const loadLatestRecap = async () => {
  const storage_object = await chrome.storage.local.get<Record<string, TraceEvent[] | undefined>>(null);
  const storage_entries = Object.entries(storage_object)
  const trace_key_pattern = /^trace:/
  const trace_arrays = storage_entries.filter(([key,value])=>{
    return (trace_key_pattern.test(key) && Array.isArray(value) && value.length > 0)
  }).map(([,value]) => {
    return value as TraceEvent[]
  })
  trace_arrays.sort((first_trace , second_trace) => {
    const first_last_timestamp = first_trace[first_trace.length - 1].timestamp;
    const second_last_timestamp = second_trace[second_trace.length - 1].timestamp;
    return second_last_timestamp - first_last_timestamp
  })
  if(trace_arrays.length !== 0){
    const latest_trace = trace_arrays[0]
    const session_events = getLatestSessionEvents(latest_trace)
    const recap = buildSessionRecap(session_events)
    console.log("Latest recap:", recap)
    return recap
  }else{
    console.log("No trace found");
    return null;
  }
}

const renderRecap = (recap:SessionRecap | null) => {
  const recap_element = document.querySelector("#recap");
  if(recap_element === null){
    console.log("Recap element not found")
  }else if(recap === null){
    console.log("Recap not found")
    recap_element.textContent = "Recap not found"
  }else{
    const slug = document.createElement("h2")
    const duration = document.createElement("p")
    const longest_gap = document.createElement("p")
    const snapshots = document.createElement("p")
    const attempts = document.createElement("p")
    slug.textContent = `Slug: ${recap.slug}`
    duration.textContent = `Duration: ${(recap.duration_ms / 1000).toFixed(1)} seconds`
    longest_gap.textContent = `Longest gap: ${(recap.longest_gap_ms / 1000).toFixed(1)} seconds`
    snapshots.textContent = `Number of snapshots: ${String(recap.snapshot_count)}`
    attempts.textContent = `Number of attempts: ${String(recap.attempts.length)}`
    recap_element.replaceChildren(slug,duration,longest_gap,snapshots,attempts)
    for(const attempt of recap.attempts){
      const attempt_element = document.createElement("p")
      attempt_element.textContent = `${attempt.source}: ${attempt.verdict}`;
      recap_element.appendChild(attempt_element)
    }
  }
}

const showLatestRecap = async () => {
  const loaded_recap = await loadLatestRecap();
  renderRecap(loaded_recap);
};

showLatestRecap();

