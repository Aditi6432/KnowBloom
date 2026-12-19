
import { useState } from "react";
import { Trash2 } from "lucide-react";
import "./DeleteConfirm.css";

type DeleteConfirmProps = {
  onConfirm: () => void;
  label?: string;
  title?: string;
  description?: string;
  className?: string;
};

function DeleteConfirm({
  onConfirm,
  label = "Delete",
  title = "Delete this item?",
  description = "This action cannot be undone.",
  className = "",
}: DeleteConfirmProps) {
  const [isOpen, setIsOpen] = useState(false);

  function handleConfirm() {
    setIsOpen(false);
    onConfirm();
  }

  return (
    <div className={`delete-action-wrapper ${className}`}>
      <button
        className="delete-trigger-btn"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label={label}
        title={label}
      >
        <Trash2 size={17} />
      </button>

      {isOpen && (
        <div className="delete-confirm-popover">
          <div className="delete-confirm-icon">
            <Trash2 size={17} />
          </div>

          <div className="delete-confirm-text">
            <strong>{title}</strong>
            <span>{description}</span>
          </div>

          <div className="delete-confirm-actions">
            <button
              className="delete-cancel-btn"
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </button>

            <button
              className="delete-confirm-btn"
              onClick={handleConfirm}
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DeleteConfirm;
