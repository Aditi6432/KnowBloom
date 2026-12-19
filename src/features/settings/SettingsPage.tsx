
import { useEffect, useState } from "react";
import {
  User, Bell, Palette, Shield, Save
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import "./SettingsPage.css";

function SettingsPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [workspace, setWorkspace] = useState("Personal Workspace");
  const [notifications, setNotifications] = useState(true);
  const [theme, setTheme] = useState(
    () => localStorage.getItem("brainbox-theme") || "Dark"
  );
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  // Load account details and saved preferences.
  useEffect(() => {
    async function loadSettings() {
      try {
        const { data, error } = await supabase.auth.getUser();

        if (error) throw error;

        const user = data.user;

        if (user) {
          setEmail(user.email || "");
          setName(
            user.user_metadata?.full_name ||
            user.email?.split("@")[0] ||
            "User"
          );
        }

        const saved = localStorage.getItem("brainbox-settings");

        if (saved) {
          const settings = JSON.parse(saved);

          setName(
            user?.user_metadata?.full_name ||
            settings.name ||
            user?.email?.split("@")[0] ||
            "User"
          );

          setWorkspace(settings.workspace || "Personal Workspace");
          setNotifications(settings.notifications ?? true);
          setTheme(
            localStorage.getItem("brainbox-theme") ||
            settings.theme ||
            "Dark"
          );
        }
      } catch (error) {
        console.error("Settings loading error:", error);
        setMessage("Could not load all settings.");
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  // Apply theme consistently.
  useEffect(() => {
    const root = document.documentElement;
    let mediaQuery: MediaQueryList | null = null;

    function applyTheme() {
      if (theme === "System") {
        const dark = window.matchMedia(
          "(prefers-color-scheme: dark)"
        ).matches;

        root.setAttribute("data-theme", dark ? "dark" : "light");
      } else {
        root.setAttribute("data-theme", theme.toLowerCase());
      }
    }

    applyTheme();

    if (theme === "System") {
      mediaQuery = window.matchMedia(
        "(prefers-color-scheme: dark)"
      );

      mediaQuery.addEventListener("change", applyTheme);
    }

    localStorage.setItem("brainbox-theme", theme);

    return () => {
      mediaQuery?.removeEventListener("change", applyTheme);
    };
  }, [theme]);

  async function saveSettings() {
    setMessage("");

    try {
      const { data, error } = await supabase.auth.getUser();

      if (error) throw error;
      if (!data.user) throw new Error("Please sign in again.");

      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          full_name: name.trim(),
        },
      });

      if (updateError) throw updateError;

      localStorage.setItem(
        "brainbox-settings",
        JSON.stringify({
          name: name.trim(),
          email,
          workspace,
          notifications,
          theme,
        })
      );

      localStorage.setItem("brainbox-theme", theme);

      window.dispatchEvent(
        new CustomEvent("brainbox-profile-updated", {
          detail: { name: name.trim() },
        })
      );

      setMessage("Settings saved successfully!");
    } catch (error) {
      console.error("Settings save error:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save settings."
      );
    }

    setTimeout(() => setMessage(""), 3000);
  }

  if (loading) {
    return (
      <div className="settings-page">
        <p>Loading your settings...</p>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div>
          <span className="settings-eyebrow">PREFERENCES</span>
          <h1>Settings</h1>
          <p>Manage your account and workspace preferences.</p>
        </div>

        <button className="settings-save" onClick={saveSettings}>
          <Save size={17} /> Save changes
        </button>
      </div>

      {message && (
        <div className="settings-success" role="status">
          {message}
        </div>
      )}

      <section className="settings-section">
        <div className="settings-section-title">
          <User size={19} />
          <div>
            <h3>Profile information</h3>
            <p>Update your personal account details.</p>
          </div>
        </div>

        <div className="settings-fields">
          <label>
            Full name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
            />
          </label>

          <label>
            Email address
            <input
              type="email"
              value={email}
              readOnly
              disabled
            />
          </label>

          <label>
            Workspace name
            <input
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-title">
          <Bell size={19} />
          <div>
            <h3>Notifications</h3>
            <p>Choose how KnowBloom keeps you updated.</p>
          </div>
        </div>

        <div className="settings-option">
          <div>
            <strong>Enable notifications</strong>
            <p>Receive updates and workspace reminders.</p>
          </div>

          <button
            className={`settings-toggle ${notifications ? "enabled" : ""}`}
            onClick={() => setNotifications(!notifications)}
            aria-label="Toggle notifications"
            aria-pressed={notifications}
          >
            <span />
          </button>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-title">
          <Palette size={19} />
          <div>
            <h3>Appearance</h3>
            <p>Choose your preferred interface theme.</p>
          </div>
        </div>

        <div className="settings-fields">
          <label>
            Theme
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              <option>Dark</option>
              <option>Light</option>
              <option>System</option>
            </select>
          </label>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-title">
          <Shield size={19} />
          <div>
            <h3>Privacy & security</h3>
            <p>Your workspace data stays under your control.</p>
          </div>
        </div>

        <div className="settings-option">
          <div>
            <strong>Cloud data storage</strong>
            <p>Your notes and documents are stored securely in Supabase.</p>
          </div>

          <span className="settings-status">Active</span>
        </div>
      </section>
    </div>
  );
}

export default SettingsPage;
