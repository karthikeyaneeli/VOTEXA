import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";
import { errorMessage } from "../utils/format";

export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const run = useRef(0);

  const load = useCallback(async (quiet = false) => {
    const id = ++run.current;
    if (!quiet) { setLoading(true); setData(undefined); }
    setError("");
    try {
      const result = await fn();
      if (id === run.current) setData(result);
    } catch (e) {
      if (id === run.current) setError(errorMessage(e));
    } finally {
      if (id === run.current) setLoading(false);
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load(); }, [load]);
  return { data, error, loading, reload: () => load(true) };
}

/** Runs a button action with busy and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const run = async (action: () => Promise<string | void>) => {
    setBusy(true); setError(""); setMessage("");
    try { setMessage((await action()) || ""); return true; }
    catch (e) { setError(errorMessage(e)); return false; }
    finally { setBusy(false); }
  };
  return { busy, error, message, run };
}
