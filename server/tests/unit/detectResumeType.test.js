const { detectResumeType } = require("../../middlewares/uploadMiddleware");

describe("detectResumeType (magic bytes)", () => {
    it("detects valid PDF buffers", () => {
        const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
        expect(detectResumeType(pdf)).toBe("application/pdf");
    });

    it("detects valid DOCX zip-like buffers containing OOXML entries", () => {
        const header = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
        const body = Buffer.from("...[Content_Types].xml...word/document.xml...");
        const docx = Buffer.concat([header, body]);
        expect(detectResumeType(docx)).toBe(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        );
    });

    it("rejects plain ZIP archives that are not DOCX documents", () => {
        const header = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
        const body = Buffer.from("somefile.txt");
        expect(detectResumeType(Buffer.concat([header, body]))).toBeNull();
    });

    it("rejects disguised executables and scripts", () => {
        expect(detectResumeType(Buffer.from("MZ\x90\x00executable"))).toBeNull();
        expect(detectResumeType(Buffer.from("<?php echo 1; ?>"))).toBeNull();
        expect(detectResumeType(Buffer.from("hi"))).toBeNull();
        expect(detectResumeType(null)).toBeNull();
    });
});
