import {useState, useEffect} from "react"
import { RecordingPauseInterval } from "../types/recording-types";

export default function useRecordingPaused() {
  //States
  //Undefined means we are not sure if the recording is paused or not
  const [is_recording_paused, setIsRecordingPaused] = useState<boolean | undefined>(undefined);

  //Functions
  const loadRecordingPausedStateFromStorage = async () => {
    const recording_state_object = await chrome.storage.local.get<Record<string, boolean>>("recording_paused")
    let recording_paused_state = recording_state_object["recording_paused"] 
    if(recording_paused_state === undefined){
      recording_paused_state = false
      await chrome.storage.local.set({"recording_paused": recording_paused_state})
    }
    setIsRecordingPaused(recording_paused_state)
  };

  const toggleRecordingPausedState = async () => {
    if (is_recording_paused === undefined) {
      return;
    }

    const next_recording_paused = !is_recording_paused;
    const now = Date.now();

    const recording_pause_intervals_object = await chrome.storage.local.get<Record<string, RecordingPauseInterval[]>>("recording_pause_intervals");

    const recording_pause_intervals = recording_pause_intervals_object["recording_pause_intervals"] ?? [];
    //if: Creats the interval , else: fills in the interval
    if (next_recording_paused) {
      recording_pause_intervals.push({
        started_at: now,
        ended_at: null,
      });
    } else {
      const open_interval = recording_pause_intervals.find((interval) => {
        return interval.ended_at === null
      });

      if (open_interval) {
        open_interval.ended_at = now;
      }
    }

    await chrome.storage.local.set({
      recording_paused: next_recording_paused,
      recording_pause_intervals: recording_pause_intervals
    });

    setIsRecordingPaused(next_recording_paused);
  };

  //Effects
  useEffect(() => {
    loadRecordingPausedStateFromStorage()
  }, []);

  return ({
    is_recording_paused,
    toggleRecordingPausedState,
  })
}
