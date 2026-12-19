
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  NotebookPen,
  FileText,
  BrainCircuit,
  Network,
  Settings,
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  Clock3,
  Sparkles,
  FolderOpen,
  Command,
  LogOut,
} from "lucide-react";

import { supabase } from "./lib/supabase";
import AuthPage from "./features/auth/AuthPage";

import NotesPage from "./features/notes/NotesPage";
import DocumentsPage from "./features/documents/DocumentsPage";
import AIAssistantPage from "./features/ai-assistant/AIAssistantPage";
import KnowledgeGraphPage from "./features/knowledge-graph/KnowledgeGraphPage";
import SearchPage from "./features/search/SearchPage";
import SettingsPage from "./features/settings/SettingsPage";

import "./App.css";

const menuItems = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "My Notes", icon: NotebookPen },
  { label: "Documents", icon: FileText },
  { label: "Search", icon: Search },
  { label: "AI Assistant", icon: BrainCircuit },
  { label: "Knowledge Graph", icon: Network },
];

type RecentNote = {
  id: string;
  title: string;
  category: string;
  updated_at: string;
};

type DashboardStats = {
  totalNotes: number;
  totalDocuments: number;
  storageUsed: number;
};

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [profileName, setProfileName] = useState(() => {
    const saved = localStorage.getItem("brainbox-settings");

    try {
      return saved
        ? JSON.parse(saved).name || "Alex Morgan"
        : "Alex Morgan";
    } catch {
      return "Alex Morgan";
    }
  });

  const [dashboardStats, setDashboardStats] =
    useState<DashboardStats>({
      totalNotes: 0,
      totalDocuments: 0,
      storageUsed: 0,
    });

  const [recentNotes, setRecentNotes] = useState<RecentNote[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  // Check Supabase login session.
  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error("Session error:", error.message);
      }

      if (mounted) {
        setUser(data.session?.user ?? null);
        setAuthLoading(false);
      }
    }

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Update profile name from logged-in account.
  useEffect(() => {
    if (user) {
      const accountName =
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "User";

      setProfileName(accountName);
    }
  }, [user]);

  // Listen for Settings profile updates.
  useEffect(() => {
    function updateProfile(event: Event) {
      const customEvent = event as CustomEvent;

      if (customEvent.detail?.name) {
        setProfileName(customEvent.detail.name);
      }
    }

    window.addEventListener("brainbox-profile-updated", updateProfile);

    return () => {
      window.removeEventListener("brainbox-profile-updated", updateProfile);
    };
  }, []);

  // Fetch real dashboard data from Supabase.
  useEffect(() => {
    if (!user || activePage !== "Dashboard") return;

    let cancelled = false;

    async function loadDashboard() {
      setDashboardLoading(true);
      setDashboardError("");

      try {
        // Get the user's notes.
        const { data: noteData, error: noteError } = await supabase
          .from("notes")
          .select("id, title, category, updated_at")
          .order("updated_at", { ascending: false });

        if (noteError) throw noteError;

        // Get the user's documents from their private folder.
        const { data: files, error: fileError } = await supabase.storage
          .from("brainbox-documents")
          .list(user.id, {
            limit: 1000,
            sortBy: {
              column: "created_at",
              order: "desc",
            },
          });

        if (fileError) throw fileError;

        const validFiles = (files || []).filter(
          (file) => file.name && !file.name.startsWith(".")
        );

        const totalStorage = validFiles.reduce(
          (total, file) =>
            total + Number(file.metadata?.size || 0),
          0
        );

        if (cancelled) return;

        setDashboardStats({
          totalNotes: noteData?.length || 0,
          totalDocuments: validFiles.length,
          storageUsed: totalStorage,
        });

        setRecentNotes((noteData || []).slice(0, 3));
      } catch (error) {
        console.error("Dashboard loading error:", error);

        if (!cancelled) {
          setDashboardError(
            "Unable to load dashboard data. Please refresh."
          );
        }
      } finally {
        if (!cancelled) {
          setDashboardLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [user, activePage]);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("Logout failed: " + error.message);
    } else {
      setActivePage("Dashboard");
    }
  }

  const firstName = profileName.trim().split(" ")[0] || "User";
  const initial = firstName.charAt(0).toUpperCase();

  function formatSize(bytes: number) {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  if (authLoading) {
    return (
      <div className="auth-loading">
        <BrainCircuit size={32} />
        <p>Loading KnowBloom...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthSuccess={() => {}} />;
  }

  const stats = [
    {
      label: "Total Notes",
      value: dashboardLoading
        ? "..."
        : String(dashboardStats.totalNotes),
      change: "Saved in your cloud",
      icon: NotebookPen,
    },
    {
      label: "Documents",
      value: dashboardLoading
        ? "..."
        : String(dashboardStats.totalDocuments),
      change: "PDF files in your library",
      icon: FileText,
    },
    {
      label: "Storage Used",
      value: dashboardLoading
        ? "..."
        : formatSize(dashboardStats.storageUsed),
      change: "Cloud document storage",
      icon: FolderOpen,
    },
    {
      label: "AI Queries",
      value: "—",
      change: "Coming soon",
      icon: Sparkles,
    },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
<div className="brand">
  <div className="brand-icon">
    <BrainCircuit size={23} />
  </div>

  <div className="brand-text">
    <span>
      Know<span className="brand-highlight">Bloom</span>
    </span>
    <small>Save what matters. Grow what you know.</small>
  </div>
</div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                className={`nav-item ${
                  activePage === item.label ? "active" : ""
                }`}
                key={item.label}
                onClick={() => setActivePage(item.label)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${
              activePage === "Settings" ? "active" : ""
            }`}
            onClick={() => setActivePage("Settings")}
          >
            <Settings size={19} /> Settings
          </button>

          <div className="profile">
            <div className="avatar">{initial}</div>

            <div className="profile-info">
              <strong>{profileName}</strong>
              <small>{user.email}</small>
            </div>

            <button
              className="logout-button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{activePage}</strong>
          </div>

          <div className="top-actions">
            <button
              className="search-button"
              onClick={() => setActivePage("Search")}
            >
              <Search size={17} />
              Search anything...
              <kbd>
                <Command size={11} /> K
              </kbd>
            </button>

            <button className="icon-button">
              <Bell size={19} />
            </button>

            <div className="avatar small-avatar">{initial}</div>
          </div>
        </header>

        {activePage === "My Notes" ? (
          <NotesPage />
        ) : activePage === "Documents" ? (
          <DocumentsPage />
        ) : activePage === "Search" ? (
          <SearchPage />
        ) : activePage === "AI Assistant" ? (
          <AIAssistantPage />
        ) : activePage === "Knowledge Graph" ? (
          <KnowledgeGraphPage />
        ) : activePage === "Settings" ? (
          <SettingsPage />
        ) : activePage === "Dashboard" ? (
          <div className="dashboard">
            <section className="welcome-section">
              <div>
                <div className="eyebrow">
                  <Sparkles size={14} /> YOUR KNOWLEDGE HUB
                </div>

                <h1>
                  {new Date().getHours() < 12
                    ? "Good morning"
                    : new Date().getHours() < 17
                    ? "Good afternoon"
                    : "Good evening"}
                  , {firstName} <span>✦</span>
                </h1>

                <p>
                  Your ideas, knowledge, and discoveries — all in one place.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={() => setActivePage("My Notes")}
              >
                <Plus size={18} /> Create new note
              </button>
            </section>

            {dashboardError && (
              <div className="document-message" role="alert">
                {dashboardError}
              </div>
            )}

            <section className="stats-grid">
              {stats.map((stat) => {
                const Icon = stat.icon;

                return (
                  <article className="stat-card" key={stat.label}>
                    <div className="stat-top">
                      <span>{stat.label}</span>

                      <div className="stat-icon">
                        <Icon size={19} />
                      </div>
                    </div>

                    <h2>{stat.value}</h2>
                    <p>{stat.change}</p>
                  </article>
                );
              })}
            </section>

            <section className="content-grid">
              <div className="panel notes-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Recent notes</h3>
                    <p>Pick up where you left off.</p>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => setActivePage("My Notes")}
                  >
                    View all <ArrowUpRight size={15} />
                  </button>
                </div>

                <div className="notes-list">
                  {dashboardLoading ? (
                    <p>Loading your recent notes...</p>
                  ) : recentNotes.length === 0 ? (
                    <p>No notes yet. Create your first note!</p>
                  ) : (
                    recentNotes.map((note) => (
                      <article className="note-row" key={note.id}>
                        <div className="note-icon purple">
                          <FileText size={20} />
                        </div>

                        <div className="note-details">
                          <strong>
                            {note.title || "Untitled Note"}
                          </strong>

                          <span>{note.category}</span>
                        </div>

                        <div className="note-date">
                          <Clock3 size={13} />
                          {new Date(note.updated_at).toLocaleDateString()}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>

              <div className="panel quick-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Quick actions</h3>
                    <p>What would you like to do?</p>
                  </div>
                </div>

                <button
                  className="quick-action"
                  onClick={() => setActivePage("My Notes")}
                >
                  <div className="quick-icon purple">
                    <Plus size={19} />
                  </div>

                  <div>
                    <strong>Create a note</strong>
                    <span>Capture a new idea</span>
                  </div>

                  <ArrowUpRight size={16} />
                </button>

                <button
                  className="quick-action"
                  onClick={() => setActivePage("Documents")}
                >
                  <div className="quick-icon blue">
                    <FileText size={19} />
                  </div>

                  <div>
                    <strong>Upload document</strong>
                    <span>Save your resources</span>
                  </div>

                  <ArrowUpRight size={16} />
                </button>

                <button
                  className="quick-action"
                  onClick={() => setActivePage("AI Assistant")}
                >
                  <div className="quick-icon green">
                    <Sparkles size={19} />
                  </div>

                  <div>
                    <strong>Ask KnowBloom AI</strong>
                    <span>Explore your knowledge</span>
                  </div>

                  <ArrowUpRight size={16} />
                </button>
              </div>
            </section>

            <section className="bottom-banner">
              <div className="banner-icon">
                <BrainCircuit size={25} />
              </div>

              <div>
                <strong>Your second brain is getting smarter.</strong>

                <p>
                  Connect your notes and discover relationships between your
                  ideas.
                </p>
              </div>

              <button onClick={() => setActivePage("Knowledge Graph")}>
                Explore knowledge graph <ArrowUpRight size={15} />
              </button>
            </section>
          </div>
        ) : (
          <div className="dashboard">
            <section className="welcome-section">
              <div>
                <div className="eyebrow">
                  <Sparkles size={14} /> KNOWBLOOM WORKSPACE
                </div>

                <h1>{activePage}</h1>
                <p>This section is coming soon. Stay tuned!</p>
              </div>

              <button
                className="primary-button"
                onClick={() => setActivePage("Dashboard")}
              >
                <ArrowUpRight size={18} /> Back to Dashboard
              </button>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
