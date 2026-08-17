"use client";

import { SignInButton, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type ChangeEvent,
} from "react";

import {
  ACCEPT_ATTRIBUTE,
  type FileAttachment,
} from "@/features/files/file-types";
import { FileChip } from "@/features/files/file-chip";
import { processUploadFile } from "@/features/files/extractors";
import {
  MAX_SELECTED_MODELS,
  MIN_SELECTED_MODELS,
  type CatalogModel,
} from "@/infrastructure/model-catalog";
import { normalizeText } from "@/infrastructure/text-normalization";

import { ModelPicker } from "./model-picker";

/**
 * The prompt box, attachments, and the models it will go to.
 */

type SelectedModel = Readonly<{ id: string; name: string }>;

type ComposerProps = {
  readonly catalog: readonly CatalogModel[] | null;
  /**
   * The ids this composer opens with: a thread's latest turn, or the catalog's
   * default trio for a thread that does not exist yet.
   */
  readonly defaultSelection: readonly string[];
  readonly disabled: boolean;
  readonly onSend: (
    prompt: string,
    models: readonly SelectedModel[],
    attachments?: readonly FileAttachment[],
  ) => void;
};

const AttachmentIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="size-4"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.5-8.5a4 4 0 0 1 5.66 5.66l-8.5 8.5a2 2 0 0 1-2.83-2.83l7.78-7.78" />
  </svg>
);

const RemoveIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="size-3"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    aria-hidden
  >
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

const SendIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="size-4"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

/**
 * The catalog is the one thing this screen cannot do without, so its failure
 * gets a sentence and a way forward rather than an empty row of chips.
 */
const CatalogUnavailable = () => {
  const router = useRouter();

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
      <p className="text-muted-foreground text-xs">
        The model list isn't loading, so there's nothing to send to yet.
      </p>
      <button
        type="button"
        onClick={() => router.refresh()}
        className="border-input hover:bg-muted rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
      >
        Try again
      </button>
    </div>
  );
};

export const Composer = ({
  catalog,
  defaultSelection,
  disabled,
  onSend,
}: ComposerProps) => {
  const { isSignedIn } = useUser();
  const [prompt, setPrompt] = useState("");
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(defaultSelection);
  const [attachments, setAttachments] = useState<readonly FileAttachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedModels = (catalog ?? []).filter((model) =>
    selectedIds.includes(model.id),
  );

  const unavailableCount = defaultSelection.filter(
    (id) => !(catalog ?? []).some((model) => model.id === id),
  ).length;

  const availableIds = selectedModels.map((model) => model.id);

  const toggleModel = (modelId: string) =>
    setSelectedIds((current) => {
      const available = current.filter((id) =>
        (catalog ?? []).some((model) => model.id === id),
      );

      if (available.includes(modelId)) {
        return available.length <= MIN_SELECTED_MODELS
          ? available
          : available.filter((id) => id !== modelId);
      }

      return available.length >= MAX_SELECTED_MODELS
        ? available
        : [...available, modelId];
    });

  const atFloor = selectedModels.length <= MIN_SELECTED_MODELS;

  const isUploadingAny = attachments.some((att) => att.status === "uploading");
  const hasReadyAttachment = attachments.some((att) => att.status === "ready");
  const hasPromptText = prompt.trim().length > 0;

  const canSend =
    !disabled &&
    (hasPromptText || hasReadyAttachment) &&
    selectedModels.length > 0 &&
    !isUploadingAny;

  const submit = () => {
    if (!canSend) return;

    const readyAttachments = attachments.filter((att) => att.status === "ready");

    onSend(
      normalizeText(prompt.trim()),
      selectedModels.map((model) => ({ id: model.id, name: normalizeText(model.name) })),
      readyAttachments,
    );
    setPrompt("");
    setAttachments([]);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const handleFiles = async (files: FileList | File[]) => {
    if (disabled || !files || files.length === 0) return;

    const fileArray = Array.from(files);
    const newItems: FileAttachment[] = fileArray.map((file) => ({
      id: `att-${crypto.randomUUID()}`,
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
      category: "unknown" as FileAttachment["category"],
      status: "uploading",
    }));

    setAttachments((current) => [...current, ...newItems]);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      const targetId = newItems[i].id;
      const processed = await processUploadFile(file, targetId);

      setAttachments((current) =>
        current.map((item) => (item.id === targetId ? processed : item)),
      );
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      handleFiles(event.target.files);
    }
    // Reset file input value so selecting the same file again triggers change
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled && !isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    // Only set dragging to false if leaving the current target container
    if (event.currentTarget.contains(event.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (!disabled && event.dataTransfer.files) {
      handleFiles(event.dataTransfer.files);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((current) => current.filter((att) => att.id !== id));
  };

  return (
    <div className="bg-background/85 sticky bottom-0 px-4 pt-2 pb-4 backdrop-blur-sm sm:px-6">
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`surface relative mx-auto max-w-5xl p-3 transition-colors ${
          isDragging ? "border-primary ring-2 ring-primary/40 bg-primary/5" : ""
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPT_ATTRIBUTE}
          onChange={handleFileInputChange}
          className="hidden"
          disabled={disabled}
        />

        {isDragging && (
          <div className="bg-background/90 absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-xl backdrop-blur-xs border-2 border-dashed border-primary">
            <AttachmentIcon />
            <p className="text-sm font-medium text-foreground">
              Drop files here to attach
            </p>
            <p className="text-muted-foreground text-xs">
              PDF, DOCX, XLSX, PPTX, CSV, TXT, JSON, MD, Images
            </p>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2 border-b border-border/50 pb-2.5">
            {attachments.map((file) => (
              <FileChip
                key={file.id}
                file={file}
                onRemove={removeAttachment}
              />
            ))}
          </div>
        )}

        <label htmlFor="prompt" className="sr-only">
          Your prompt
        </label>
        <textarea
          id="prompt"
          rows={2}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Ask anything or attach documents & images. Enter to send, shift + enter for a new line."
          className="placeholder:text-muted-foreground w-full resize-none bg-transparent px-1 py-1 text-[15px] leading-relaxed outline-none disabled:opacity-60"
        />

        <div className="mt-2 flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="border-input hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40"
              aria-label="Attach files"
              title="Attach files (PDF, Word, Excel, PowerPoint, CSV, Text, JSON, Images)"
            >
              <AttachmentIcon />
              <span>Attach</span>
            </button>

            {!catalog ? (
              <CatalogUnavailable />
            ) : (
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {selectedModels.map((model) => (
                  <span
                    key={model.id}
                    className="border-border text-muted-foreground inline-flex items-center gap-1.5 rounded-full border py-1 pr-1.5 pl-2.5 text-xs"
                  >
                    {model.name}
                    <button
                      type="button"
                      disabled={atFloor}
                      onClick={() => toggleModel(model.id)}
                      className="hover:text-foreground rounded-full p-0.5 transition-colors disabled:opacity-40"
                      aria-label={`Remove ${model.name}`}
                      title={atFloor ? "Keep at least one model" : undefined}
                    >
                      <RemoveIcon />
                    </button>
                  </span>
                ))}
                <ModelPicker
                  catalog={catalog}
                  selectedIds={availableIds}
                  onToggle={toggleModel}
                />
              </div>
            )}
          </div>

          {isSignedIn ? (
            <button
              type="button"
              disabled={!canSend}
              onClick={submit}
              className="bg-primary text-primary-foreground hover:bg-primary/90 flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-40"
              aria-label="Send prompt"
            >
              <SendIcon />
            </button>
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="border-input hover:bg-muted shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
              >
                Sign in to send
              </button>
            </SignInButton>
          )}
        </div>
      </div>

      <p className="text-muted-foreground mx-auto mt-2 max-w-5xl text-center text-xs">
        {unavailableCount === 0
          ? "Upload files and compare up to three models in real time. All free."
          : selectedModels.length === 0
            ? "None of this thread's models are on the free list any more. Pick one to carry on."
            : `${unavailableCount === 1 ? "One of this thread's models is" : `${unavailableCount} of this thread's models are`} no longer free, so this turn goes to the rest.`}
      </p>
    </div>
  );
};
