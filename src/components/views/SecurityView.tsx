import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { detectPlaintextSecrets, runSecurityScenarios } from '../../core/securityEngine';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { SecurityScenarioResult } from '../../core/types';

export const SecurityView: React.FC = () => {
  const { state, topology, updateOAuthProfile, showNotice } = useWorkspace();
  const profile = state.oauthProfile;

  const [results, setResults] = useState<SecurityScenarioResult[]>(() =>
    runSecurityScenarios(topology, profile, state.customRegistry.length),
  );
  const [newScope, setNewScope] = useState('');
  const [newOrigin, setNewOrigin] = useState('');
  const [scanText, setScanText] = useState('');

  const secretFindings = useMemo(() => detectPlaintextSecrets(scanText), [scanText]);
  const passedCount = results.filter((r) => r.passed).length;

  const runAll = () => {
    const next = runSecurityScenarios(topology, profile, state.customRegistry.length);
    setResults(next);
    showNotice(`Security simulation complete: ${next.filter((r) => r.passed).length}/${next.length} passed.`);
  };

  const addScope = () => {
    const clean = newScope.trim();
    if (!clean || profile.scopes.includes(clean)) return;
    updateOAuthProfile({ scopes: [...profile.scopes, clean] });
    setNewScope('');
  };

  const addOrigin = () => {
    const clean = newOrigin.trim();
    if (!clean || profile.allowedOrigins.includes(clean)) return;
    updateOAuthProfile({ allowedOrigins: [...profile.allowedOrigins, clean] });
    setNewOrigin('');
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D9CFC0] pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7D776D]">
            OAuth 2.1 &amp; Policy Verification
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[#111110]">
            Security Center
          </h1>
          <p className="mt-1 text-sm text-[#57524A]">
            Configure RFC 9728 / RFC 8707 OAuth 2.1 policies, scan configs for plaintext secrets, and simulate all 7 authorization scenarios.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="border border-[#D9CFC0] bg-[#F1EBE0] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#57524A]">
            SIMULATED CHECKS · {passedCount}/{results.length} PASS
          </span>
          <button
            type="button"
            onClick={runAll}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 bg-[#111110] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#FAF7F2]"
          >
            <Play className="h-3.5 w-3.5" />
            Run All 7 Scenarios
          </button>
        </div>
      </div>

      {/* Token Lifecycle Rail */}
      <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
          OAuth 2.1 Token Lifecycle
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {[
            { step: '01', title: 'Authorize', sub: 'RFC 9728 Metadata' },
            { step: '02', title: 'PKCE S256', sub: `Method: ${profile.pkceMethod}` },
            { step: '03', title: 'Token Exchange', sub: profile.rfc8707ResourceIndicator ? 'RFC 8707 Bound' : 'Unbound' },
            { step: '04', title: 'Active TTL', sub: `${profile.tokenTtlSeconds}s max` },
            { step: '05', title: 'Refresh Rotate', sub: 'Short-lived bearer' },
          ].map((item, idx, arr) => (
            <React.Fragment key={item.step}>
              <div className="min-w-[140px] flex-1 border border-[#D9CFC0] bg-[#FAF7F2] p-3">
                <div className="font-mono text-[10px] text-[#7D776D]">{item.step}</div>
                <div className="text-xs font-medium text-[#111110]">{item.title}</div>
                <div className="mt-0.5 font-mono text-[10px] text-[#57524A]">{item.sub}</div>
              </div>
              {idx < arr.length - 1 && <ArrowRight className="h-4 w-4 shrink-0 text-[#7D776D]" />}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Editable OAuth Profile */}
        <div className="flex flex-col gap-4 border border-[#D9CFC0] bg-[#FFFFFF] p-5 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#E9E1D3] pb-2.5">
            <KeyRound className="h-4 w-4 text-[#111110]" />
            <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
              OAuth 2.1 Profile (Placeholders Only)
            </h2>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase text-[#7D776D]">Issuer URL</span>
            <input
              type="url"
              value={profile.issuerUrl}
              onChange={(e) => updateOAuthProfile({ issuerUrl: e.target.value })}
              className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase text-[#7D776D]">JWKS URI</span>
            <input
              type="url"
              value={profile.jwksUri}
              onChange={(e) => updateOAuthProfile({ jwksUri: e.target.value })}
              className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10px] uppercase text-[#7D776D]">Client ID Placeholder</span>
              <input
                type="text"
                value={profile.clientIdPlaceholder}
                onChange={(e) => updateOAuthProfile({ clientIdPlaceholder: e.target.value })}
                className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#111110]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[10px] uppercase text-[#7D776D]">Token TTL (sec)</span>
              <input
                type="number"
                min={60}
                max={86400}
                value={profile.tokenTtlSeconds}
                onChange={(e) => updateOAuthProfile({ tokenTtlSeconds: Number(e.target.value) || 900 })}
                className="border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#111110]"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-[#111110]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={profile.rfc9728Discovery}
                onChange={(e) => updateOAuthProfile({ rfc9728Discovery: e.target.checked })}
                className="accent-[#111110]"
              />
              RFC 9728 Discovery
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={profile.rfc8707ResourceIndicator}
                onChange={(e) => updateOAuthProfile({ rfc8707ResourceIndicator: e.target.checked })}
                className="accent-[#111110]"
              />
              RFC 8707 Resource Indicator
            </label>
          </div>

          {/* Scopes */}
          <div>
            <span className="font-mono text-[10px] uppercase text-[#7D776D]">Scopes</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {profile.scopes.map((scope) => (
                <span key={scope} className="inline-flex items-center gap-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2 py-0.5 font-mono text-[10px] text-[#111110]">
                  {scope}
                  <button
                    type="button"
                    onClick={() => updateOAuthProfile({ scopes: profile.scopes.filter((s) => s !== scope) })}
                    className="text-[#7D776D] hover:text-[#8D3B2B]"
                    aria-label={`Remove scope ${scope}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                placeholder="mcp:tools.write"
                className="flex-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs text-[#111110]"
              />
              <button
                type="button"
                onClick={addScope}
                className="flex items-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[10px] uppercase hover:bg-[#ECE5D8]"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>
          </div>

          {/* Origins */}
          <div>
            <span className="font-mono text-[10px] uppercase text-[#7D776D]">Allowed Origins</span>
            <ul className="mt-1.5 flex flex-col gap-1">
              {profile.allowedOrigins.map((origin) => (
                <li key={origin} className="flex items-center justify-between gap-2 border border-[#E9E1D3] bg-[#FAF7F2] px-2.5 py-1 font-mono text-[11px] text-[#111110]">
                  <span className="truncate">{origin}</span>
                  <button
                    type="button"
                    onClick={() => updateOAuthProfile({ allowedOrigins: profile.allowedOrigins.filter((o) => o !== origin) })}
                    className="text-[#7D776D] hover:text-[#8D3B2B]"
                    aria-label={`Remove origin ${origin}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={newOrigin}
                onChange={(e) => setNewOrigin(e.target.value)}
                placeholder="https://app.example.com"
                className="flex-1 border border-[#D9CFC0] bg-[#FAF7F2] px-2.5 py-1 font-mono text-xs text-[#111110]"
              />
              <button
                type="button"
                onClick={addOrigin}
                className="flex items-center gap-1 border border-[#D9CFC0] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[10px] uppercase hover:bg-[#ECE5D8]"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>
          </div>
        </div>

        {/* Right: 7 Scenario Results + Secret Scanner */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
            <h2 className="border-b border-[#E9E1D3] pb-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
              Security Scenario Results ({passedCount}/{results.length} Passed)
            </h2>
            <ul className="mt-3 flex flex-col gap-2.5">
              {results.map((sc) => (
                <li
                  key={sc.id}
                  className={`border p-3.5 ${
                    sc.passed ? 'border-[#D9CFC0] bg-[#FAF7F2]' : 'border-[#8D3B2B] bg-[#FAF2F0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {sc.passed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3B6244]" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-[#8D3B2B]" />
                      )}
                      <span className="text-xs font-medium text-[#111110]">{sc.name}</span>
                    </div>
                    <span className="font-mono text-[10px] uppercase text-[#57524A]">
                      {sc.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#57524A]">{sc.observedOutcome}</p>
                  {!sc.passed && (
                    <p className="mt-1.5 font-mono text-[10px] text-[#8D3B2B]">
                      Remediation: {sc.remediation}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-[#D9CFC0] bg-[#FFFFFF] p-5">
            <div className="flex items-center gap-2 border-b border-[#E9E1D3] pb-2.5">
              <ShieldCheck className="h-4 w-4 text-[#111110]" />
              <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#111110]">
                Plaintext Secret Scanner
              </h2>
            </div>
            <textarea
              rows={3}
              value={scanText}
              onChange={(e) => setScanText(e.target.value)}
              placeholder="Paste sample mcp.json, headers, or env snippets to check for accidentally pasted keys..."
              className="mt-3 w-full border border-[#D9CFC0] bg-[#FAF7F2] p-2.5 font-mono text-xs text-[#111110] outline-none focus:border-[#111110]"
            />
            {scanText.trim() && (
              secretFindings.length > 0 ? (
                <div className="mt-2 flex flex-col gap-1 border border-[#8D3B2B] bg-[#FAF2F0] px-3 py-2 text-xs text-[#8D3B2B]">
                  <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase">
                    <ShieldAlert className="h-3.5 w-3.5" /> Secret Patterns Found
                  </span>
                  {secretFindings.map((f) => (
                    <span key={f}>• {f}</span>
                  ))}
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 border border-[#D9CFC0] bg-[#F2F7F3] px-3 py-2 text-xs text-[#3B6244]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  No plaintext secret patterns detected.
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
