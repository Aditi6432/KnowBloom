
import { useEffect, useState } from "react";
import {
  BrainCircuit,
  Send,
  Plus,
  Sparkles,
  User,
  Bot,
  FileText,
  Lightbulb,
  Code,
  File,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import "./AIAssistantPage.css";

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
};

type PdfDocument = {
  name: string;
  path: string;
};

const suggestions = [
  {
    icon: FileText,
    title: "Summarize my notes",
    description: "Get key points from your knowledge",
    prompt: "How can I summarize my study notes effectively?",
  },
  {
    icon: Lightbulb,
    title: "Explain a concept",
    description: "Understand difficult topics easily",
    prompt: "Explain a difficult computer science concept in simple terms.",
  },
  {
    icon: Code,
    title: "Help me with code",
    description: "Understand and improve your code",
    prompt: "Give me tips for writing clean and maintainable code.",
  },
];

function AIAssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [documents, setDocuments] = useState<PdfDocument[]>([]);
  const [selectedPdf, setSelectedPdf] = useState("");
  const [loadingDocuments, setLoadingDocuments] = useState(true);

  useEffect(() => {
    const loadDocuments = async () => {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          throw new Error("Please sign in to access your documents.");
        }

        const userId = authData.user.id;

        const { data, error } = await supabase.storage
          .from("brainbox-documents")
          .list(userId, {
            limit: 100,
            sortBy: {
              column: "created_at",
              order: "desc",
            },
          });

        if (error) throw error;

        const pdfs = (data || [])
          .filter(
            (file) =>
              file.name &&
              !file.name.startsWith(".") &&
              file.name.toLowerCase().endsWith(".pdf")
          )
          .map((file) => ({
            name: file.name.replace(/^[0-9a-f-]+-/i, ""),
            path: `${userId}/${file.name}`,
          }));

        setDocuments(pdfs);
      } catch (error) {
        console.error("Document loading error:", error);
      } finally {
        setLoadingDocuments(false);
      }
    };

    loadDocuments();
  }, []);

  const sendMessage = async (text?: string) => {
    const content = (text ?? input).trim();

    if (!content || loading) return;

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content,
    };

    setMessages((previous) => [...previous, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke(
        "smooth-worker",
        {
          body: {
            message: content,
            selectedPdf: selectedPdf || null,
          },
        }
      );

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const response: Message = {
        id: Date.now() + 1,
        role: "assistant",
        content:
          data?.reply ||
          "I couldn't generate a response. Please try again.",
      };

      setMessages((previous) => [...previous, response]);
    } catch (error) {
      console.error("KnowBloom AI error:", error);

      const response: Message = {
        id: Date.now() + 1,
        role: "assistant",
        content:
          error instanceof Error
            ? `Sorry, I couldn't connect to KnowBloom AI: ${error.message}`
            : "Sorry, something went wrong. Please try again.",
      };

      setMessages((previous) => [...previous, response]);
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setInput("");
  };

  return (
    <div className="ai-page">
      <div className="ai-header">
        <div>
          <div className="ai-eyebrow">
            <Sparkles size={14} /> YOUR INTELLIGENT WORKSPACE
          </div>
          <h1>AI Assistant</h1>
          <p>Think, explore, and discover with KnowBloom AI.</p>
        </div>

        <button className="new-chat-button" onClick={startNewChat}>
          <Plus size={17} /> New chat
        </button>
      </div>

      <div className="ai-chat-container">
        {messages.length === 0 ? (
          <div className="ai-welcome">
            <div className="ai-logo">
              <BrainCircuit size={32} />
            </div>

            <h2>What would you like to explore?</h2>
            <p>
              Ask questions, understand complex topics, or brainstorm
              your next big idea.
            </p>

            <div className="suggestion-grid">
              {suggestions.map((suggestion) => {
                const Icon = suggestion.icon;

                return (
                  <button
                    className="suggestion-card"
                    key={suggestion.title}
                    onClick={() => sendMessage(suggestion.prompt)}
                    disabled={loading}
                  >
                    <div className="suggestion-icon">
                      <Icon size={20} />
                    </div>
                    <strong>{suggestion.title}</strong>
                    <span>{suggestion.description}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="message-list">
            {messages.map((message) => (
              <div
                className={`message-row ${message.role}`}
                key={message.id}
              >
                <div className="message-avatar">
                  {message.role === "assistant" ? (
                    <Bot size={19} />
                  ) : (
                    <User size={19} />
                  )}
                </div>

                <div className="message-content">
                  <strong>
                    {message.role === "assistant" ? "KnowBloom AI" : "You"}
                  </strong>
                  <p>{message.content}</p>
                </div>
              </div>
            ))}

            {loading && (
              <div className="message-row assistant">
                <div className="message-avatar">
                  <Bot size={19} />
                </div>
                <div className="message-content">
                  <strong>KnowBloom AI</strong>
                  <p>Thinking...</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="ai-input-area">
        <div className="ai-document-selector">
          <File size={17} />
          <select
            value={selectedPdf}
            onChange={(event) => setSelectedPdf(event.target.value)}
            disabled={loadingDocuments || loading || documents.length === 0}
          >
            <option value="">
              {loadingDocuments
                ? "Loading your PDFs..."
                : documents.length === 0
                  ? "No PDFs uploaded"
                  : "Chat with all recent PDFs"}
            </option>

            {documents.map((document) => (
              <option key={document.path} value={document.path}>
                {document.name}
              </option>
            ))}
          </select>
        </div>

        <form
          className="ai-input-box"
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage();
          }}
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask KnowBloom anything..."
            disabled={loading}
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </form>

        <p className="ai-disclaimer">
          KnowBloom AI can make mistakes. Verify important information.
        </p>
      </div>
    </div>
  );
}

export default AIAssistantPage;
