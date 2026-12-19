
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  FileText,
  StickyNote,
  Clock,
  Folder,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import "./SearchPage.css";

type Note = {
  id: string;
  title: string;
  content: string;
  category: string;
  updatedAt: string;
};

type DocumentItem = {
  id: string;
  name: string;
  size: number;
  uploadedAt: string;
};

type SearchResult = {
  id: string;
  title: string;
  description: string;
  category: string;
  updatedAt: string;
  type: "note" | "document";
};

function getDocumentName(fileName: string) {
  const name = fileName.replace(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i,
    ""
  );

  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

function SearchPage() {
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadSearchData() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;

        if (!user) {
          throw new Error("Please sign in to search your library.");
        }

        const { data: noteData, error: noteError } = await supabase
          .from("notes")
          .select("id, title, content, category, updated_at")
          .order("updated_at", { ascending: false });

        if (noteError) throw noteError;

        const { data: documentData, error: documentError } =
          await supabase.storage
            .from("brainbox-documents")
            .list(user.id, {
              limit: 1000,
              sortBy: {
                column: "created_at",
                order: "desc",
              },
            });

        if (documentError) throw documentError;

        if (cancelled) return;

        const formattedNotes: Note[] = (noteData || []).map((note) => ({
          id: note.id,
          title: note.title || "Untitled Note",
          content: note.content || "",
          category: note.category || "General",
          updatedAt: note.updated_at,
        }));

        const formattedDocuments: DocumentItem[] = (
          documentData || []
        )
          .filter(
            (file) =>
              file.name !== ".emptyFolderPlaceholder" &&
              file.name.toLowerCase().endsWith(".pdf")
          )
          .map((file) => ({
            id: file.id || file.name,
            name: getDocumentName(file.name),
            size: file.metadata?.size || 0,
            uploadedAt: file.created_at || file.updated_at || "",
          }));

        setNotes(formattedNotes);
        setDocuments(formattedDocuments);
      } catch (err) {
        console.error("Search loading error:", err);

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load your cloud library."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSearchData();

    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo<SearchResult[]>(() => {
    const searchText = query.trim().toLowerCase();

    if (!searchText) return [];

    const noteResults: SearchResult[] = notes
      .filter((note) =>
        `${note.title} ${note.content} ${note.category}`
          .toLowerCase()
          .includes(searchText)
      )
      .map((note) => ({
        id: note.id,
        title: note.title,
        description: note.content || "No content available.",
        category: note.category,
        updatedAt: note.updatedAt,
        type: "note",
      }));

    const documentResults: SearchResult[] = documents
      .filter((doc) =>
        doc.name.toLowerCase().includes(searchText)
      )
      .map((doc) => ({
        id: doc.id,
        title: doc.name,
        description: "Uploaded PDF document",
        category: "PDF Document",
        updatedAt: doc.uploadedAt,
        type: "document",
      }));

    return [...noteResults, ...documentResults].sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() -
        new Date(a.updatedAt).getTime()
    );
  }, [query, notes, documents]);

  return (
    <div className="search-page">
      <header className="search-header">
        <div>
          <span className="search-eyebrow">
            YOUR KNOWLEDGE, CONNECTED
          </span>

          <h1>Universal Search</h1>

          <p>
            Find anything across your notes and documents.
          </p>
        </div>
      </header>

      <section className="universal-search-box">
        <Search size={22} />

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes, ideas, and documents..."
          autoFocus
        />

        {query && (
          <button
            onClick={() => setQuery("")}
            aria-label="Clear search"
          >
            <X size={18} />
          </button>
        )}
      </section>

      <div className="search-info">
        <span>
          <StickyNote size={15} />
          {notes.length} Notes
        </span>

        <span>
          <FileText size={15} />
          {documents.length} Documents
        </span>
      </div>

      <section className="search-results">
        {loading ? (
          <div className="search-empty">
            <p>Loading your cloud library...</p>
          </div>
        ) : error ? (
          <div className="search-empty">
            <p>{error}</p>
          </div>
        ) : !query.trim() ? (
          <div className="search-empty">
            <div className="search-empty-icon">
              <Search size={30} />
            </div>

            <h2>Search your knowledge space</h2>

            <p>
              Enter a keyword to find matching notes and PDF documents.
            </p>
          </div>
        ) : results.length === 0 ? (
          <div className="search-empty">
            <div className="search-empty-icon">
              <Folder size={30} />
            </div>

            <h2>No results found</h2>

            <p>
              Try another keyword or check your spelling.
            </p>
          </div>
        ) : (
          <>
            <div className="search-results-heading">
              <h2>Search results</h2>
              <span>{results.length} found</span>
            </div>

            <div className="search-results-list">
              {results.map((result) => (
                <article
                  className="search-result-card"
                  key={`${result.type}-${result.id}`}
                >
                  <div
                    className={`search-result-icon ${result.type}`}
                  >
                    {result.type === "note" ? (
                      <StickyNote size={21} />
                    ) : (
                      <FileText size={21} />
                    )}
                  </div>

                  <div className="search-result-content">
                    <div className="search-result-title">
                      <h3>{result.title}</h3>

                      <span
                        className={`result-type ${result.type}`}
                      >
                        {result.type === "note" ? "NOTE" : "PDF"}
                      </span>
                    </div>

                    <p>{result.description}</p>

                    <div className="search-result-meta">
                      <span>{result.category}</span>

                      <span>
                        <Clock size={13} />

                        {result.updatedAt
                          ? new Date(
                              result.updatedAt
                            ).toLocaleDateString()
                          : "Date unavailable"}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default SearchPage;
