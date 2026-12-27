import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { loadBell } from "@/app/actions/notifications";
import type { Bell } from "@/lib/notifications";
import { stayConnected } from "./use-live-board";

/** The bell as the page was loaded with it, kept up to date from then on. */
export function useLiveBell(loaded: Bell) {
  const isOnMyBoards = usePathname() === "/";
  const [previous, setPrevious] = useState(loaded);
  const [bell, setBell] = useState(loaded);
  const [latest, setLatest] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  if (previous !== loaded) {
    setPrevious(loaded);
    setBell(loaded);
  }

  useEffect(() => stayConnected("bell=1", setLatest, () => {}), []);

  useEffect(() => {
    if (latest === null || latest === bell.version) return;
    let isOld = false;
    const wait = failures === 0 ? 100 : Math.min(500 * 2 ** failures, 15_000);
    const timer = setTimeout(async () => {
      try {
        const now = await loadBell(isOnMyBoards);
        if (isOld) return;
        setBell(now);
        setFailures(0);
      } catch {
        if (!isOld) setFailures((count) => count + 1);
      }
    }, wait);
    return () => {
      isOld = true;
      clearTimeout(timer);
    };
  }, [latest, bell, failures, isOnMyBoards]);

  return bell;
}
