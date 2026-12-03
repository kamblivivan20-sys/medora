"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginAdminAction } from "@/actions/authActions";
import { Lock, KeyRound, User, ArrowRight, AlertCircle } from "lucide-react";

export default function StealthVaultLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await loginAdminAction({ username, password, accessKey });
      if (res.success) {
        window.location.assign("/vault-9x4k2m/dashboard");
        return;
      }
      setError(res.error || "Access denied");
    } catch {
      // Blocked network (IP lock) or connection problem: never leave the button spinning
      setError("Access denied");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#0e1116]">
      <div className="w-full max-w-md">
        <div className="bg-[#151921] border border-[#252b36] rounded-2xl p-8 sm:p-10 shadow-2xl space-y-6">
          <div className="space-y-1.5 border-b border-[#252b36] pb-5">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#8ab4be]">
              Restricted Director Access
            </span>
            <h2 className="font-display text-3xl text-white">Clinic Control Vault</h2>
            <p className="text-xs text-[#8b92a1]">
              Multi-factor cryptographic verification required.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-[#2f1515] border border-[#612727] flex items-start space-x-2.5 text-[#fca5a5] text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#9ca2ae] mb-1.5">
                Director Username
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-2.5 w-4 h-4 text-[#646b78]" />
                <input
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="Enter private director username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#0e1116] border border-[#2d3543] rounded-lg text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#9ca2ae] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 w-4 h-4 text-[#646b78]" />
                <input
                  type="password"
                  required
                  autoComplete="off"
                  placeholder="Enter director password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#0e1116] border border-[#2d3543] rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-[#9ca2ae] mb-1.5">
                Clinic Master Passkey
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-2.5 w-4 h-4 text-[#646b78]" />
                <input
                  type="password"
                  required
                  autoComplete="off"
                  placeholder="VAULT-..."
                  value={accessKey}
                  onChange={(e) => setAccessKey(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#0e1116] border border-[#2d3543] rounded-lg text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0f4c5c]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center space-x-2 py-3 bg-[#0f4c5c] hover:bg-[#136074] text-white font-semibold rounded-lg transition text-sm mt-2 disabled:opacity-60"
            >
              <span>{loading ? "Verifying Vault Keys..." : "Unlock Control Vault"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
