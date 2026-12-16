import { describe, expect, it } from "vitest";

import {
  CV_FILE_LIMITS,
  validatePDFFile,
  normaliseCVText,
  extractPDFText,
} from "@/lib/ai/cv-analysis/pdf-extractor";

function createFile(
  name = "sample.pdf",
  type = "application/pdf",
  size = 100
) {
  return new File(
    [new Uint8Array(size)],
    name,
    { type }
  );
}

describe("CV PDF limits", () => {
  it("defines expected PDF limits", () => {
    expect(CV_FILE_LIMITS).toEqual({
      maxFileSize: 5 * 1024 * 1024,
      maxPages: 10,
      minTextLength: 100,
      maxTextLength: 15000,
    });
  });
});

describe("CV PDF file validation", () => {
  it("accepts a PDF file", () => {
    expect(validatePDFFile(createFile())).toBeNull();
  });

  it("accepts uppercase PDF extensions", () => {
    expect(validatePDFFile(
      createFile("CV.PDF")
    )).toBeNull();
  });

  it("accepts an unspecified MIME type", () => {
    expect(validatePDFFile(
      createFile("cv.pdf", "")
    )).toBeNull();
  });

  it("rejects non-PDF extensions", () => {
    expect(validatePDFFile(
      createFile("cv.docx")
    )).not.toBeNull();
  });

  it("rejects invalid MIME types", () => {
    expect(validatePDFFile(
      createFile("cv.pdf", "text/plain")
    )).not.toBeNull();
  });

  it("rejects empty files", () => {
    expect(validatePDFFile(
      createFile("cv.pdf", "application/pdf", 0)
    )).not.toBeNull();
  });

  it("accepts exactly 5 MB", () => {
    expect(validatePDFFile(
      createFile(
        "cv.pdf",
        "application/pdf",
        5 * 1024 * 1024
      )
    )).toBeNull();
  });

  it("rejects files exceeding 5 MB", () => {
    expect(validatePDFFile(
      createFile(
        "cv.pdf",
        "application/pdf",
        5 * 1024 * 1024 + 1
      )
    )).not.toBeNull();
  });
});

describe("CV text normalisation", () => {
  it("trims surrounding whitespace", () => {
    expect(normaliseCVText("  React  "))
      .toBe("React");
  });

  it("normalises Windows line endings", () => {
    expect(normaliseCVText("React\r\nTypeScript"))
      .toBe("React\nTypeScript");
  });

  it("normalises standalone carriage returns", () => {
    expect(normaliseCVText("React\rTypeScript"))
      .toBe("React\nTypeScript");
  });

  it("removes null characters", () => {
    expect(normaliseCVText("Re\u0000act"))
      .toBe("React");
  });

  it("collapses repeated spaces", () => {
    expect(normaliseCVText("React    Developer"))
      .toBe("React Developer");
  });

  it("normalises tabs", () => {
    expect(normaliseCVText("React\t\tDeveloper"))
      .toBe("React Developer");
  });

  it("removes leading line indentation", () => {
    expect(normaliseCVText("Skills\n    React"))
      .toBe("Skills\nReact");
  });

  it("collapses excessive blank lines", () => {
    expect(normaliseCVText("Skills\n\n\n\nReact"))
      .toBe("Skills\n\nReact");
  });

  it("handles empty text", () => {
    expect(normaliseCVText("")).toBe("");
  });

  it("preserves Unicode text", () => {
    expect(normaliseCVText("Education – 2021–2025"))
      .toBe("Education – 2021–2025");
  });
});

describe("CV PDF extraction safeguards", () => {
  it("rejects invalid PDF signatures", async () => {
    const file = new File(
      ["This is not a PDF document."],
      "cv.pdf",
      { type: "application/pdf" }
    );

    expect(await extractPDFText(file)).toEqual({
      success: false,
      message: "The selected file is not a valid PDF.",
    });
  });

  it("rejects unsupported files before extraction", async () => {
    const result = await extractPDFText(
      createFile("cv.txt", "text/plain")
    );

    expect(result.success).toBe(false);
  });

  it("rejects empty PDFs before extraction", async () => {
    const result = await extractPDFText(
      createFile("cv.pdf", "application/pdf", 0)
    );

    expect(result.success).toBe(false);
  });
});

describe("CV PDF extraction cancellation", () => {
  it("rejects an already cancelled extraction", async () => {
    const controller = new AbortController();

    controller.abort();

    const file = new File(
      ["%PDF-1.7\nSynthetic test document"],
      "sample.pdf",
      { type: "application/pdf" }
    );

    const result = await extractPDFText(
      file,
      controller.signal
    );

    expect(result).toEqual({
      success: false,
      message: "PDF extraction was cancelled.",
    });
  });

  it("cancels while reading PDF file contents", async () => {
    const controller = new AbortController();

    const file = new File(
      ["%PDF-1.7\nSynthetic test document"],
      "sample.pdf",
      { type: "application/pdf" }
    );

    let completeRead!: (value: ArrayBuffer) => void;

    Object.defineProperty(file, "arrayBuffer", {
      value: () =>
        new Promise<ArrayBuffer>((resolve) => {
          completeRead = resolve;
        }),
    });

    const pending = extractPDFText(
      file,
      controller.signal
    );

    controller.abort();

    try {
      expect(await pending).toEqual({
        success: false,
        message: "PDF extraction was cancelled.",
      });
    } finally {
      completeRead(new ArrayBuffer(0));
    }
  });

  it("retains file validation with an active signal", async () => {
    const controller = new AbortController();

    const result = await extractPDFText(
      createFile("cv.txt", "text/plain"),
      controller.signal
    );

    expect(result).toEqual({
      success: false,
      message: "Please select a PDF file.",
    });
  });

  it("rejects invalid signatures with an active signal", async () => {
    const controller = new AbortController();

    const file = new File(
      ["Invalid PDF content"],
      "sample.pdf",
      { type: "application/pdf" }
    );

    expect(
      await extractPDFText(file, controller.signal)
    ).toEqual({
      success: false,
      message: "The selected file is not a valid PDF.",
    });
  });
});
