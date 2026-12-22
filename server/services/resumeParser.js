/**
 * Extracts plain text from PDF and DOCX buffers for AI resume parsing.
 * Pure JS parsers keep container images portable and avoid native binaries.
 */
const AppError = require("../utils/AppError");

const MAX_EXTRACTED_CHARS = 15_000;

const normalizeExtractedText = (rawText) => {
    const cleaned = (typeof rawText === "string" ? rawText : "")
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

    return {
        fullText: cleaned,
        truncatedForAI:
            cleaned.length > MAX_EXTRACTED_CHARS ? cleaned.slice(0, MAX_EXTRACTED_CHARS) : cleaned,
    };
};

const extractResumeText = async (buffer, mimeType) => {
    try {
        let rawText = "";

        if (mimeType === "application/pdf") {
            // Lazy require so modules that don't parse PDFs avoid loading pdf-parse at startup.
            // Copy into a standalone Uint8Array so pdf.js reads exact byte offsets on Node 24.
            const pdfParse = require("pdf-parse");
            const data = new Uint8Array(
                buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
            );
            const parsed = await pdfParse(data);
            rawText = parsed?.text || "";
        } else if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
            const mammoth = require("mammoth");
            const parsed = await mammoth.extractRawText({ buffer });
            rawText = parsed?.value || "";
        } else {
            throw AppError.badRequest("Unsupported resume format. Please upload a PDF or DOCX file.");
        }

        const { fullText, truncatedForAI } = normalizeExtractedText(rawText);

        if (!fullText || fullText.length < 30) {
            throw AppError.badRequest(
                "Could not extract readable text from this file. If it is a scanned PDF or image, please upload a text-based PDF or DOCX resume."
            );
        }

        return {
            text: fullText,
            aiText: truncatedForAI,
            textLength: fullText.length,
        };
    } catch (err) {
        if (err instanceof AppError) throw err;
        throw AppError.badRequest(
            "Unable to read this resume file. Please make sure the PDF or DOCX is valid and not password-protected."
        );
    }
};

module.exports = {
    extractResumeText,
    MAX_EXTRACTED_CHARS,
};
