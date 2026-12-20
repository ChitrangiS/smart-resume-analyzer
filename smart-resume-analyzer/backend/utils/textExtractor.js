
const path = require("path");
const { PDFParse } = require("pdf-parse");
const mammoth = require("mammoth");
const { AppError } = require("./errors");

const MIN_TEXT_CHARS = 50;

function matchesSignature(ext, buf) {
  if (ext === ".pdf") return buf.slice(0, 5).toString("latin1") === "%PDF-";
  if (ext === ".docx") return buf[0] === 0x50 && buf[1] === 0x4b;
  if (ext === ".txt") return !buf.includes(0);
  return false;
}

function clean(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractText(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  const buf = file.buffer;

  if (!buf || buf.length === 0) {
    throw new AppError(400, "The uploaded file is empty.");
  }

  if (!matchesSignature(ext, buf)) {
    throw new AppError(
      415,
      `This file is not a valid ${ext.slice(1).toUpperCase()} document.`
    );
  }

  let text;

  try {
    if (ext === ".pdf") {
      const parser = new PDFParse({
        data: Buffer.from(Uint8Array.from(buf))
      });

      try {
        const result = await parser.getText();
        text = result.text;
      } finally {
        await parser.destroy();
      }
    } else if (ext === ".docx") {
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    } else {
      text = buf.toString("utf8");
    }
  } catch (err) {
    console.error(`Text extraction failed (${ext}):`, err.message);
    throw new AppError(
      422,
      "The file could not be read. It may be corrupted or password-protected."
    );
  }

  text = clean(text || "");

  if (text.length < MIN_TEXT_CHARS) {
    throw new AppError(
      422,
      "Not enough readable text was found. If this is a scanned image, upload a text-based PDF or DOCX instead."
    );
  }

  return text;
}

module.exports = { extractText };
