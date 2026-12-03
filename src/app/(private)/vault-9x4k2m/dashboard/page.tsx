"use client";

import { useEffect, useState } from "react";
import VaultConsoleView from "@/components/VaultConsoleView";

/**
 * Only one director tab may be open at a time (per browser).
 * Uses the browser's Web Locks API: the first tab holds the lock until it is closed.
 */
export default function StealthAdminDashboardPage() {
  const [state, setState] = useState<"checking" | "ok" | "blocked">("checking");

  useEffect(() => {
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (!locks) {
      setState("ok");
      return;
    }
    let release: (() => void) | null = null;
    locks.request("medora-director-vault", { ifAvailable: true }, (lock) => {
      if (!lock) {
        setState("blocked");
        return;
      }
      setState("ok");
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    });
    return () => {
      if (release) release();
    };
  }, []);

  if (state === "checking") return null;

  if (state === "blocked") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 bg-[#0e1116]">
        <div className="max-w-md w-full bg-[#151921] border border-[#252b36] rounded-2xl p-8 text-center space-y-3">
          <h2 className="font-display text-2xl text-white">Vault already open</h2>
          <p className="text-sm text-[#9ca2ae]">
            The director vault is already open in another tab. Close the other tab, then reload this one.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 px-4 py-2 rounded-lg bg-[#0f4c5c] hover:bg-[#136074] text-white text-sm font-semibold"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }

  return <VaultConsoleView mode="platform" />;
}
