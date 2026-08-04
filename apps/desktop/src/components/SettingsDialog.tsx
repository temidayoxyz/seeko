import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bot,
  Check,
  ChevronRight,
  Database,
  GitBranch,
  Info,
  KeyRound,
  Laptop,
  Network,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { bridge } from "../lib/bridge";
import { useWorkspace } from "../state/workspace";
import type { Theme } from "../types";
import { IconButton, Segmented } from "./Ui";

const tabs = [
  { id: "general", label: "General", icon: SlidersHorizontal },
  { id: "models", label: "Models", icon: Bot },
  { id: "agent", label: "Agent", icon: ShieldCheck },
  { id: "sandbox", label: "Sandbox", icon: Laptop },
  { id: "mcp", label: "MCP", icon: Network },
  { id: "git", label: "Git", icon: GitBranch },
  { id: "privacy", label: "Privacy", icon: KeyRound },
  { id: "about", label: "About", icon: Info },
] as const;

type TabId = (typeof tabs)[number]["id"];

const profileSchema = z.object({
  name: z.string().min(2, "Name the profile"),
  providerType: z.string().min(1),
  baseUrl: z.string().url("Enter a valid URL").or(z.literal("")),
  apiKey: z.string(),
});

type ProfileForm = z.infer<typeof profileSchema>;

function SettingRow({ label, detail, children }: { label: string; detail: string; children: React.ReactNode }) {
  return <div className="setting-row"><div><strong>{label}</strong><p>{detail}</p></div><div>{children}</div></div>;
}

function ModelsSettings() {
  const { localProviders, profiles, addProfile, setProviders } = useWorkspace();
  const [adding, setAdding] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: "", providerType: "openai", baseUrl: "https://api.openai.com/v1", apiKey: "" },
  });
  const submit = handleSubmit(async (values) => {
    const profile = await bridge.saveProfile({ ...values, baseUrl: values.baseUrl || undefined, apiKey: values.apiKey || undefined });
    addProfile(profile);
    reset();
    setAdding(false);
  });
  const detect = async () => {
    setDetecting(true);
    try { setProviders(await bridge.detectProviders(), profiles); } finally { setDetecting(false); }
  };
  return (
    <div className="settings-page">
      <div className="settings-heading"><div><h2>Models</h2><p>Bring your own provider profiles, keys, and local endpoints.</p></div><button className="button secondary" onClick={() => setAdding(true)}><Plus size={13} /> Add profile</button></div>
      <section>
        <h3>Provider profiles</h3>
        <div className="profile-list">
          {profiles.map((profile) => (
            <div className="profile-card" key={profile.id}>
              <span className="provider-logo">{profile.providerType.slice(0, 1).toUpperCase()}</span>
              <div><strong>{profile.name}</strong><p>{profile.baseUrl ?? profile.providerType}</p></div>
              <span className="verified-label"><ShieldCheck size={12} /> {profile.hasSecret ? "Key secured" : "No key"}</span>
              <ChevronRight size={14} />
            </div>
          ))}
          {profiles.length === 0 && <div className="settings-empty">No cloud provider profiles yet.</div>}
        </div>
      </section>
      <section>
        <div className="section-heading"><div><h3>Local inference</h3><p>Seeko checks loopback endpoints only.</p></div><button className="button subtle" onClick={() => void detect()} disabled={detecting}><RefreshCw size={13} className={detecting ? "spin" : ""} /> Detect</button></div>
        <div className="profile-list">
          {localProviders.map((provider) => (
            <div className="profile-card" key={provider.name}>
              <span className="provider-logo local"><Database size={15} /></span>
              <div><strong>{provider.name}</strong><p>{provider.baseUrl}</p></div>
              <span className={provider.available ? "verified-label" : "muted-label"}>{provider.available ? `${provider.models.length} models` : "Not found"}</span>
            </div>
          ))}
        </div>
      </section>
      {adding && (
        <div className="nested-dialog-backdrop">
          <form className="profile-form" onSubmit={(event) => void submit(event)}>
            <div className="dialog-title"><div><h3>Add provider profile</h3><p>Secrets are written directly to the operating system credential store.</p></div><IconButton label="Close" onClick={() => setAdding(false)}><X size={15} /></IconButton></div>
            <label>Name<input {...register("name")} placeholder="OpenAI — work" />{errors.name && <small>{errors.name.message}</small>}</label>
            <label>Provider<select {...register("providerType")}><option value="openai">OpenAI</option><option value="openai-compatible">OpenAI-compatible</option><option value="ollama">Ollama</option><option value="lmstudio">LM Studio</option></select></label>
            <label>Base URL<input {...register("baseUrl")} placeholder="https://api.example.com/v1" />{errors.baseUrl && <small>{errors.baseUrl.message}</small>}</label>
            <label>API key<input {...register("apiKey")} type="password" autoComplete="new-password" placeholder="Stored securely; never shown again" /></label>
            <div className="form-note"><KeyRound size={13} /> Seeko never stores raw keys in SQLite or diagnostic exports.</div>
            <div className="dialog-actions"><button type="button" className="button subtle" onClick={() => setAdding(false)}>Cancel</button><button className="button primary" disabled={isSubmitting}>Save profile</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function AboutSettings() {
  return (
    <div className="settings-page about-page">
      <img src="/seeko-icon.png" alt="Seeko" />
      <h2>Seeko</h2>
      <p className="about-version">Version 0.1.0-alpha.1</p>
      <p>Your projects. Your models. Your keys. No Seeko account required.</p>
      <div className="about-grid">
        <div><span>Build channel</span><strong>alpha</strong></div>
        <div><span>Runtime</span><strong>0.146.0 · e363b08</strong></div>
        <div><span>Protocol</span><strong>app-server v2</strong></div>
        <div><span>Data store</span><strong>Local SQLite</strong></div>
      </div>
      <div className="legal-note">Seeko is an independent product and is not an official OpenAI product. Runtime attribution and open-source licences are included with each release.</div>
      <div className="about-links"><a href="https://github.com/temidayoxyz/seeko" target="_blank" rel="noreferrer">Source</a><a href="https://github.com/temidayoxyz/seeko/blob/main/THIRD_PARTY_NOTICES.md" target="_blank" rel="noreferrer">Open-source licences</a><a href="https://github.com/temidayoxyz/seeko/security/policy" target="_blank" rel="noreferrer">Security</a></div>
    </div>
  );
}

export function SettingsDialog() {
  const { settingsOpen, setSettingsOpen, theme, setTheme, offline, setOffline, permissionMode, setPermissionMode } = useWorkspace();
  const [tab, setTab] = useState<TabId>("general");
  useEffect(() => {
    if (!settingsOpen) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setSettingsOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [settingsOpen, setSettingsOpen]);
  if (!settingsOpen) return null;
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setSettingsOpen(false)}>
      <div className="settings-dialog" role="dialog" aria-modal="true" aria-label="Seeko settings">
        <aside>
          <div className="settings-brand"><img src="/seeko-icon.png" alt="" /><strong>Settings</strong></div>
          <nav>{tabs.map((item) => { const Icon = item.icon; return <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}><Icon size={14} />{item.label}</button>; })}</nav>
          <span>Seeko 0.1.0-alpha.1</span>
        </aside>
        <div className="settings-main">
          <IconButton className="settings-close" label="Close settings" onClick={() => setSettingsOpen(false)}><X size={16} /></IconButton>
          {tab === "general" && <div className="settings-page"><div className="settings-heading"><div><h2>General</h2><p>Appearance and startup behavior.</p></div></div><section><h3>Appearance</h3><SettingRow label="Theme" detail="Follow the operating system or keep one theme."><Segmented value={theme} onChange={setTheme} options={[{ value: "system" as Theme, label: "System" }, { value: "light" as Theme, label: "Light" }, { value: "dark" as Theme, label: "Dark" }]} /></SettingRow><SettingRow label="Accent" detail="A restrained signal color for active controls."><div className="accent-options">{["blue", "cyan", "green"].map((accent) => <button key={accent} aria-label={`${accent} accent`} className={localStorage.getItem("seeko-accent") === accent || (!localStorage.getItem("seeko-accent") && accent === "blue") ? "active" : ""} data-color={accent} onClick={(event) => { localStorage.setItem("seeko-accent", accent); document.documentElement.dataset.accent = accent; event.currentTarget.parentElement?.querySelectorAll("button").forEach((button) => button.classList.toggle("active", button === event.currentTarget)); }} />)}</div></SettingRow></section><section><h3>Workspace</h3><SettingRow label="Reopen last workspace" detail="Restore selected project, thread, and panels on launch."><label className="switch"><input type="checkbox" defaultChecked /><span /></label></SettingRow><SettingRow label="Reduced motion" detail="Follows the operating system by default."><label className="switch"><input type="checkbox" /><span /></label></SettingRow></section></div>}
          {tab === "models" && <ModelsSettings />}
          {tab === "agent" && <div className="settings-page"><div className="settings-heading"><div><h2>Agent</h2><p>Defaults for new coding turns.</p></div></div><section><h3>Permission default</h3><SettingRow label="Mode" detail="The active mode is always visible beside the model selector."><select className="settings-select" value={permissionMode} onChange={(event) => setPermissionMode(event.target.value as typeof permissionMode)}><option value="review">Review</option><option value="workspace">Workspace</option><option value="autonomous">Autonomous</option></select></SettingRow><SettingRow label="Context continuation" detail="Offer a structured handoff before context is exhausted."><select className="settings-select" defaultValue="80"><option value="70">At 70%</option><option value="80">At 80%</option><option value="90">At 90%</option></select></SettingRow></section></div>}
          {tab === "sandbox" && <div className="settings-page"><div className="settings-heading"><div><h2>Sandbox</h2><p>Actual enforcement used for commands and file writes.</p></div></div><section><div className="policy-card"><Laptop size={18} /><div><strong>Protected host mode</strong><p>Project-local writes, no inherited secrets, network off until allowed.</p></div><span><Check size={12} /> Active</span></div><div className="policy-card muted"><Database size={18} /><div><strong>Container isolation</strong><p>Optional non-root Docker or Podman environment with a controlled workspace.</p></div><button className="button subtle" disabled>Not configured</button></div></section></div>}
          {tab === "mcp" && <div className="settings-page"><div className="settings-heading"><div><h2>MCP</h2><p>Tool servers are configured in the pinned agent runtime.</p></div></div><div className="info-block"><Network size={18} /><div><strong>No servers configured in Seeko</strong><p>Add stdio or supported remote servers to the runtime configuration. Seeko surfaces health, tools, logs, and per-call approvals in the project tools panel.</p></div></div></div>}
          {tab === "git" && <div className="settings-page"><div className="settings-heading"><div><h2>Git</h2><p>Seeko uses the system Git executable.</p></div></div><section><SettingRow label="Git executable" detail="Resolved directly from PATH; never invoked through a shell."><code>git</code></SettingRow><SettingRow label="Confirm before push" detail="Push always requires an explicit external-action confirmation."><label className="switch"><input type="checkbox" checked readOnly /><span /></label></SettingRow></section></div>}
          {tab === "privacy" && <div className="settings-page"><div className="settings-heading"><div><h2>Privacy</h2><p>Control every network boundary.</p></div></div><section><SettingRow label="Offline mode" detail="Allows localhost inference; blocks remote models, MCP, Git network actions, telemetry, and update checks."><label className="switch"><input type="checkbox" checked={offline} onChange={(event) => setOffline(event.target.checked)} /><span /></label></SettingRow><SettingRow label="Telemetry" detail="Anonymous product telemetry is off by default."><label className="switch"><input type="checkbox" disabled /><span /></label></SettingRow></section><div className="info-block"><KeyRound size={18} /><div><strong>Credentials stay out of SQLite</strong><p>Saved keys use Keychain, Credential Manager, or Secret Service. If secure storage is unavailable, Seeko refuses to save them.</p></div></div></div>}
          {tab === "about" && <AboutSettings />}
        </div>
      </div>
    </div>
  );
}
