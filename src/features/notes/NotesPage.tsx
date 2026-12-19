
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Search, Save, FileText, Clock,
  ArrowLeft, Folder, X
} from "lucide-react";
import "./NotesPage.css";
import DeleteConfirm from "../../components/DeleteConfirm";
import RichTextEditor from "./RichTextEditor";
import { supabase } from "../../lib/supabase";

type Note = {
  id: string;
  title: string;
  content: string;
  category: string;
  updatedAt: string;
};

const STORAGE_KEY = "brainbox-notes";

function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState("");

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedNote = notes.find((note) => note.id === selectedId);

  // Load notes belonging to the signed-in user.
  useEffect(() => {
    async function loadNotes() {
      try {
        setLoading(true);
        setSyncError("");

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) throw new Error("Please sign in again.");

        setUserId(user.id);

        // Migrate existing browser notes once for this account.
        const migrationKey = `brainbox-notes-migrated-${user.id}`;
        const alreadyMigrated = localStorage.getItem(migrationKey);

        if (!alreadyMigrated) {
          let localNotes: Note[] = [];

          try {
            localNotes = JSON.parse(
              localStorage.getItem(STORAGE_KEY) || "[]"
            );
          } catch {
            localNotes = [];
          }

          if (localNotes.length > 0) {
            const migratedNotes = localNotes.map((note) => ({
              id: crypto.randomUUID(),
              user_id: user.id,
              title: note.title || "Untitled Note",
              content: note.content || "",
              category: note.category || "Personal",
              updated_at: note.updatedAt || new Date().toISOString(),
            }));

            const { error: migrationError } = await supabase
              .from("notes")
              .insert(migratedNotes);

            if (migrationError) throw migrationError;
          }

          localStorage.setItem(migrationKey, "true");
        }

        const { data, error } = await supabase
          .from("notes")
          .select("*")
          .order("updated_at", { ascending: false });

        if (error) throw error;

        const cloudNotes: Note[] = (data || []).map((note) => ({
          id: note.id,
          title: note.title,
          content: note.content,
          category: note.category,
          updatedAt: note.updated_at,
        }));

        setNotes(cloudNotes);
      } catch (error) {
        console.error("Could not load notes:", error);
        setSyncError(
          error instanceof Error ? error.message : "Could not load notes."
        );
      } finally {
        setLoading(false);
      }
    }

    loadNotes();

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  // Save changes to Supabase automatically.
  useEffect(() => {
    if (loading || !userId || notes.length === 0) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);

    saveTimer.current = setTimeout(async () => {
      const cloudNotes = notes.map((note) => ({
        id: note.id,
        user_id: userId,
        title: note.title || "Untitled Note",
        content: note.content,
        category: note.category,
        updated_at: note.updatedAt,
      }));

      const { error } = await supabase
        .from("notes")
        .upsert(cloudNotes, { onConflict: "id" });

      if (error) {
        console.error("Could not save notes:", error);
        setSyncError("Cloud save failed. Please check your connection.");
      } else {
        setSyncError("");
      }
    }, 600);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [notes, userId, loading]);

  // Keep a local backup as well.
  useEffect(() => {
    if (!loading) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    }
  }, [notes, loading]);

  const filteredNotes = useMemo(() => {
    return notes.filter((note) =>
      `${note.title} ${note.content} ${note.category}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [notes, search]);

  function createNote() {
    const newNote: Note = {
      id: crypto.randomUUID(),
      title: "Untitled Note",
      content: "",
      category: "Personal",
      updatedAt: new Date().toISOString(),
    };

    setNotes((previous) => [newNote, ...previous]);
    setSelectedId(newNote.id);
  }

  function updateNote(field: keyof Note, value: string) {
    setNotes((previous) =>
      previous.map((note) =>
        note.id === selectedId
          ? { ...note, [field]: value, updatedAt: new Date().toISOString() }
          : note
      )
    );
  }

  async function deleteNote(id: string) {
    setDeletingId(id);

    setTimeout(async () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);

      const { error } = await supabase
        .from("notes")
        .delete()
        .eq("id", id);

      if (error) {
        console.error("Could not delete note:", error);
        setSyncError("Could not delete this note from the cloud.");
        setDeletingId(null);
        return;
      }

      setNotes((previous) => previous.filter((note) => note.id !== id));

      if (selectedId === id) {
        setSelectedId(null);
      }

      setDeletingId(null);
    }, 300);
  }

  if (loading) {
    return (
      <div className="notes-page">
        <p>Loading your cloud notes...</p>
      </div>
    );
  }

  return (
    <div className="notes-page">
      <div className="notes-header">
        <div>
          <span className="notes-eyebrow">YOUR KNOWLEDGE SPACE</span>
          <h1>My Notes</h1>
          <p>Capture ideas. Organize thoughts. Build knowledge.</p>
          {syncError && <p role="alert">{syncError}</p>}
        </div>

        <button className="notes-create-btn" onClick={createNote}>
          <Plus size={18} /> New Note
        </button>
      </div>

      <div className="notes-workspace">
        <aside className="notes-list-panel">
          <div className="notes-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your notes..."
            />

            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="notes-list-heading">
            <span>ALL NOTES</span>
            <span>{filteredNotes.length}</span>
          </div>

          <div className="notes-items">
            {filteredNotes.map((note) => (
              <button
                key={note.id}
                className={`notes-list-item ${
                  selectedId === note.id ? "selected" : ""
                } ${deletingId === note.id ? "delete-animating" : ""}`}
                onClick={() => {
                  if (deletingId !== note.id) {
                    setSelectedId(note.id);
                  }
                }}
              >
                <FileText size={18} />

                <div>
                  <strong>{note.title || "Untitled Note"}</strong>
                  <span>
                    {note.category} ·{" "}
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </button>
            ))}

            {filteredNotes.length === 0 && (
              <div className="notes-empty-list">
                <Folder size={25} />
                <p>
                  {search
                    ? "No matching notes."
                    : "No notes yet. Create your first note!"}
                </p>
              </div>
            )}
          </div>
        </aside>

        <section
          className={`note-editor ${
            deletingId === selectedId ? "delete-animating" : ""
          }`}
        >
          {selectedNote ? (
            <>
              <div className="editor-toolbar">
                <button
                  className="back-button"
                  onClick={() => setSelectedId(null)}
                >
                  <ArrowLeft size={17} /> Back
                </button>

                <span className="saved-indicator">
                  <Save size={14} /> Saved automatically
                </span>

                <DeleteConfirm
                  label="Delete note"
                  title="Delete this note?"
                  description="This note will be permanently removed."
                  className="notes-delete-control"
                  onConfirm={() => deleteNote(selectedNote.id)}
                />
              </div>

              <input
                className="note-title-input"
                value={selectedNote.title}
                onChange={(e) => updateNote("title", e.target.value)}
                placeholder="Give your note a title..."
              />

              <div className="note-category">
                <Folder size={15} />

                <select
                  value={selectedNote.category}
                  onChange={(e) => updateNote("category", e.target.value)}
                >
                  <option>Personal</option>
                  <option>Development</option>
                  <option>Computer Science</option>
                  <option>Research</option>
                  <option>Ideas</option>
                </select>
              </div>

              <RichTextEditor
                content={selectedNote.content}
                onChange={(value) => updateNote("content", value)}
              />

              <div className="editor-footer">
                <span>
                  <Clock size={13} /> Last edited:{" "}
                  {new Date(selectedNote.updatedAt).toLocaleString()}
                </span>

                <span>{selectedNote.content.length} characters</span>
              </div>
            </>
          ) : (
            <div className="editor-empty">
              <div className="editor-empty-icon">
                <FileText size={30} />
              </div>

              <h2>Your ideas deserve a space.</h2>

              <p>
                Select an existing note or create a new one to get started.
              </p>

              <button className="notes-create-btn" onClick={createNote}>
                <Plus size={17} /> Create your first note
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default NotesPage;
