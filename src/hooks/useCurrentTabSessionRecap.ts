import { useEffect, useState } from "react";
import { getCurrentTabIdentity, getSessionRecapFromCurrentTabIdentity } from "../sidepanel-helpers";
import type { SessionRecap } from "../types/recap-types";

export default function useCurrentTabSessionRecap() {
  //States
  //undefined means we are still loading recap, null means recap cannot be loaded since a leetcode problem is not connected to.
  const [ current_tab_session_recap, setCurrentTabSessionRecap] = useState<SessionRecap | null | undefined>(undefined);

  //Functioins
  const refreshCurrentTabSessionRecap = async () => {
    const current_tab_identity = await getCurrentTabIdentity();

    if (current_tab_identity === null) {
      setCurrentTabSessionRecap(null);
      return;
    }

    const loaded_recap = await getSessionRecapFromCurrentTabIdentity(current_tab_identity);

    setCurrentTabSessionRecap(loaded_recap);
  };

  const handleStorageChanged = (changes: Record<string, chrome.storage.StorageChange>, area_name: string) => {
    if(area_name !== "local"){
      return;
    }
    const trace_changed = Object.keys(changes).some((key) => {
      return key.startsWith("trace:")
    })
    if(trace_changed){
      void refreshCurrentTabSessionRecap();
    }
  };

  const handleTabActivated = () => {
    void refreshCurrentTabSessionRecap();
  };

  //Effects
  useEffect(() => {
    void refreshCurrentTabSessionRecap();
    chrome.storage.onChanged.addListener(handleStorageChanged)
    chrome.tabs.onActivated.addListener(handleTabActivated);
    //clean up function will be ran by react automaticlly when effect has to run again, so we dont have multiple listeners
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChanged)
      chrome.tabs.onActivated.removeListener(handleTabActivated)
    }
  }, []);

  return (
    current_tab_session_recap
  )
}