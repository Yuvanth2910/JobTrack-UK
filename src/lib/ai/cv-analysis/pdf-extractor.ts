"use client";

export const CV_FILE_LIMITS = {
  maxFileSize: 5 * 1024 * 1024,
  maxPages: 10,
  minTextLength: 100,
  maxTextLength: 15000,
} as const;

export const PDF_EXTRACTION_TIMEOUT_MS = 20_000;

export type PDFExtractionResult =
  | {
      success: true;
      text: string;
      pageCount: number;
      fileName: string;
    }
  | {
      success: false;
      message: string;
    };

export function validatePDFFile(
  file: File
): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return "Please select a PDF file.";
  }

  if (file.type && file.type !== "application/pdf") {
    return "The selected file must be a PDF.";
  }

  if (file.size === 0) {
    return "The selected PDF is empty.";
  }

  if (file.size > CV_FILE_LIMITS.maxFileSize) {
    return "The PDF must not exceed 5 MB.";
  }

  return null;
}

export function normaliseCVText(
  text: string
): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractPDFText(
  file: File,
  signal?: AbortSignal
): Promise<PDFExtractionResult> {
  const timeout = AbortSignal.timeout(
    PDF_EXTRACTION_TIMEOUT_MS
  );

  const extractionSignal = signal
    ? AbortSignal.any([signal, timeout])
    : timeout;

  let abortListener: (() => void) | undefined;

  const cancelled = new Promise<PDFExtractionResult>(
    (resolve) => {
      abortListener = () => {
        resolve({
          success: false,
          message: signal?.aborted
            ? "PDF extraction was cancelled."
            : "PDF extraction timed out. Please try a simpler PDF or paste your CV text manually.",
        });
      };

      if (extractionSignal.aborted) {
        abortListener();
      } else {
        extractionSignal.addEventListener(
          "abort",
          abortListener,
          { once: true }
        );
      }
    }
  );

  try {
    return await Promise.race([
      extractPDFTextInternal(file, extractionSignal),
      cancelled,
    ]);
  } finally {
    if (abortListener) {
      extractionSignal.removeEventListener(
        "abort",
        abortListener
      );
    }
  }
}

async function extractPDFTextInternal(
  file: File,
  signal: AbortSignal
): Promise<PDFExtractionResult> {
  const validationError = validatePDFFile(file);

  if (validationError) {
    return {
      success: false,
      message: validationError,
    };
  }

  let cleanup: (() => Promise<void>) | undefined;
  let destroyPromise: Promise<void> | undefined;

  function destroy() {
    if (cleanup && !destroyPromise) {
      destroyPromise = Promise.resolve()
        .then(cleanup)
        .catch(() => undefined);
    }

    return destroyPromise;
  }

  function handleAbort() {
    void destroy();
  }

  signal.addEventListener("abort", handleAbort, {
    once: true,
  });

  try {
    signal.throwIfAborted();
    const data = new Uint8Array(
      await file.arrayBuffer()
    );

    signal.throwIfAborted();

    const signature = new TextDecoder().decode(
      data.slice(0, 5)
    );

    if (signature !== "%PDF-") {
      return {
        success: false,
        message: "The selected file is not a valid PDF.",
      };
    }

    const pdfjs = await import("pdfjs-dist");

    signal.throwIfAborted();

    pdfjs.GlobalWorkerOptions.workerSrc =
      "/workers/pdf.worker.min.mjs";

    const loadingTask = pdfjs.getDocument({
      data,
      useWasm: false,
      disableFontFace: true,
      useSystemFonts: false,
      stopAtErrors: true,
    });

    cleanup = () => loadingTask.destroy();

    signal.throwIfAborted();

    const pdf = await loadingTask.promise;

    signal.throwIfAborted();

    if (pdf.numPages > CV_FILE_LIMITS.maxPages) {
      return {
        success: false,
        message: "The PDF must not exceed 10 pages.",
      };
    }

    const pages: string[] = [];

    let characterCount = 0;

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      signal.throwIfAborted();

      const page = await pdf.getPage(pageNumber);

      try {
        signal.throwIfAborted();

        const content = await page.getTextContent();

        signal.throwIfAborted();

        const pageText = normaliseCVText(
          content.items
            .map((item) => {
              if (!("str" in item)) {
                return "";
              }

              return item.str +
                (item.hasEOL ? "\n" : " ");
            })
            .join("")
        );

        characterCount += pageText.length + 2;

        if (
          characterCount >
          CV_FILE_LIMITS.maxTextLength + 2
        ) {
          return {
            success: false,
            message:
              "The extracted CV is too long. Please paste a shorter version manually.",
          };
        }

        pages.push(pageText);
      } finally {
        page.cleanup();
      }
    }

    const text = normaliseCVText(
      pages.join("\n\n")
    );

    if (text.length < CV_FILE_LIMITS.minTextLength) {
      return {
        success: false,
        message:
          "Not enough readable text was found. If your CV is scanned, please paste its text manually.",
      };
    }

    if (text.length > CV_FILE_LIMITS.maxTextLength) {
      return {
        success: false,
        message:
          "CV text must not exceed 15,000 characters.",
      };
    }

    return {
      success: true,
      text,
      pageCount: pdf.numPages,
      fileName: file.name,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "PasswordException"
    ) {
      return {
        success: false,
        message:
          "Password-protected PDFs are not supported. Please use an unlocked PDF.",
      };
    }

    return {
      success: false,
      message:
        "Unable to extract text from this PDF. Please try another PDF or paste your CV text manually.",
    };
  } finally {
    signal.removeEventListener("abort", handleAbort);

    await destroy();
  }
}
