
import { useEffect, useMemo, useState } from "react";
import {
  Upload, Search, FileText, Eye,
  X, FilePlus2, HardDrive
} from "lucide-react";
import "./DocumentsPage.css";
import DeleteConfirm from "../../components/DeleteConfirm";
import { supabase } from "../../lib/supabase";

type DocumentItem = {
  id: string;
  name: string;
  size: number;
  uploadedAt: string;
  path: string;
};

type LocalDocument = {
  id: string;
  name: string;
  size: number;
  uploadedAt: string;
  file: Blob;
};

const DB_NAME = "brainbox-documents";
const STORE_NAME = "documents";
const BUCKET = "brainbox-documents";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getLocalDocuments(): Promise<LocalDocument[]> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
      db.close();
    };

    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Load cloud documents and migrate existing browser PDFs.
  useEffect(() => {
    let cancelled = false;

    async function loadDocuments() {
      try {
        setLoading(true);
        setMessage("");

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) throw new Error("Please sign in again.");

        const migrationKey = `brainbox-documents-migrated-${user.id}`;
        const alreadyMigrated = localStorage.getItem(migrationKey);

        if (!alreadyMigrated) {
          const localDocuments = await getLocalDocuments();

          for (const doc of localDocuments) {
            const safeName = encodeURIComponent(doc.name);
            const path = `${user.id}/${doc.id}-${safeName}`;

            const { error } = await supabase.storage
              .from(BUCKET)
              .upload(path, doc.file, {
                contentType: "application/pdf",
                upsert: true,
              });

            if (error) throw error;
          }

          // Mark complete only after all existing files upload.
          localStorage.setItem(migrationKey, "true");
        }

        const { data, error } = await supabase.storage
          .from(BUCKET)
          .list(user.id, {
            limit: 1000,
            sortBy: { column: "created_at", order: "desc" },
          });

        if (error) throw error;

        const cloudDocuments: DocumentItem[] = (data || [])
          .filter((file) => file.name && !file.name.startsWith("."))
          .map((file) => {
            const separator = file.name.indexOf("-");
            const encodedName =
              separator >= 0 ? file.name.slice(separator + 1) : file.name;

            let originalName = encodedName;

            try {
              originalName = decodeURIComponent(encodedName);
            } catch {
              // Keep the original filename if decoding fails.
            }

            return {
              id: file.name.slice(0, separator),
              name: originalName,
              size: Number(file.metadata?.size || 0),
              uploadedAt: file.created_at || new Date().toISOString(),
              path: `${user.id}/${file.name}`,
            };
          });

        if (!cancelled) {
          setDocuments(cloudDocuments);
        }
      } catch (error) {
        console.error("Could not load documents:", error);

        if (!cancelled) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Could not load cloud documents."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDocuments();

    return () => {
      cancelled = true;
    };
  }, []);

  // Revoke temporary preview URL when it changes or the page unmounts.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) =>
      doc.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [documents, search]);

  async function uploadDocument(file?: File) {
    if (!file) return;

    if (file.type !== "application/pdf") {
      setMessage("Please select a PDF file.");
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setMessage("The PDF must be smaller than 50 MB.");
      return;
    }

    try {
      setMessage("Uploading PDF...");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again.");

      const id = crypto.randomUUID();
      const safeName = encodeURIComponent(file.name);
      const path = `${user.id}/${id}-${safeName}`;

      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (error) throw error;

      const documentItem: DocumentItem = {
        id,
        name: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString(),
        path,
      };

      setDocuments((previous) => [documentItem, ...previous]);
      setMessage("PDF uploaded successfully!");
    } catch (error) {
      console.error("Upload failed:", error);
      setMessage(
        error instanceof Error ? error.message : "PDF upload failed."
      );
    }
  }

  async function deleteDocument(doc: DocumentItem) {
    setDeletingId(doc.id);

    setTimeout(async () => {
      const { error } = await supabase.storage
        .from(BUCKET)
        .remove([doc.path]);

      if (error) {
        console.error("Delete failed:", error);
        setMessage("Could not delete this document.");
        setDeletingId(null);
        return;
      }

      setDocuments((previous) =>
        previous.filter((item) => item.id !== doc.id)
      );

      setMessage("Document deleted.");
      setDeletingId(null);
    }, 300);
  }

  async function previewDocument(doc: DocumentItem) {
    try {
      setMessage("");

      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(doc.path, 60 * 60);

      if (error) throw error;

      setPreview(data.signedUrl);
    } catch (error) {
      console.error("Preview failed:", error);
      setMessage("Could not open this PDF. Please try again.");
    }
  }

  function formatSize(bytes: number) {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return (
    <div className="documents-page">
      <header className="documents-header">
        <div>
          <span className="documents-eyebrow">YOUR KNOWLEDGE LIBRARY</span>
          <h1>Documents</h1>
          <p>Keep all your important research and resources together.</p>
        </div>

        <label className="upload-button">
          <Upload size={18} />
          Upload PDF
          <input
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(e) => {
              uploadDocument(e.target.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
        </label>
      </header>

      <div className="document-stats">
        <div className="document-stat-card">
          <FileText size={20} />
          <div>
            <strong>{documents.length}</strong>
            <span>Total documents</span>
          </div>
        </div>

        <div className="document-stat-card">
          <HardDrive size={20} />
          <div>
            <strong>
              {formatSize(
                documents.reduce((total, doc) => total + doc.size, 0)
              )}
            </strong>
            <span>Storage used</span>
          </div>
        </div>
      </div>

      {message && (
        <div className="document-message">
          {message}
          <button onClick={() => setMessage("")} aria-label="Dismiss message">
            <X size={15} />
          </button>
        </div>
      )}

      <section className="document-library">
        <div className="document-library-heading">
          <div>
            <h2>All documents</h2>
            <p>Your uploaded PDF collection</p>
          </div>

          <div className="document-search">
            <Search size={17} />
            <input
              placeholder="Search documents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="document-empty">
            Loading your documents...
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="document-empty">
            <div className="document-empty-icon">
              <FilePlus2 size={30} />
            </div>

            <h3>{search ? "No documents found" : "Your library is empty"}</h3>

            <p>
              {search
                ? "Try another search."
                : "Upload your first PDF to start building your knowledge library."}
            </p>
          </div>
        ) : (
          <div className="document-grid">
            {filteredDocuments.map((doc) => (
              <article
                className={`document-card ${
                  deletingId === doc.id ? "delete-animating" : ""
                }`}
                key={doc.id}
              >
                <div className="document-card-top">
                  <div className="pdf-icon">
                    <FileText size={25} />
                    <span>PDF</span>
                  </div>

                  <DeleteConfirm
                    label={`Delete ${doc.name}`}
                    title="Delete this document?"
                    description="This PDF will be permanently removed."
                    onConfirm={() => deleteDocument(doc)}
                  />
                </div>

                <h3 title={doc.name}>{doc.name}</h3>

                <p>{formatSize(doc.size)}</p>

                <div className="document-card-footer">
                  <span>
                    {new Date(doc.uploadedAt).toLocaleDateString()}
                  </span>

                  <button onClick={() => previewDocument(doc)}>
                    <Eye size={15} /> Preview
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {preview && (
        <div className="pdf-modal">
          <div className="pdf-modal-content">
            <div className="pdf-modal-header">
              <strong>Document Preview</strong>
              <button
                onClick={() => setPreview(null)}
                aria-label="Close preview"
              >
                <X size={20} />
              </button>
            </div>

            <iframe src={preview} title="PDF Preview" />
          </div>
        </div>
      )}
    </div>
  );
}

export default DocumentsPage;
