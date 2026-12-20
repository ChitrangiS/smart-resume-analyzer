# ResumeIQ – Smart Resume Analyzer

A full-stack web app that analyzes a resume (PDF/DOCX), extracts skills, education and experience, compares it with a target role or a pasted job description, and generates AI feedback on how to improve it.

> **About the score:** the match scores are transparent keyword-overlap estimates (formulas below). They are **not** real ATS scores, and no ATS vendor's algorithm is being imitated.

![Result page](docs/screenshots/result.png)

## Features

- **Upload & parsing** – PDF, DOCX (and TXT), max 5 MB. Validates extension, file signature, size, empty/corrupt files and scanned PDFs with no text, with a clear error for each.
- **Structured extraction** – detected skills, education and experience lines, and which resume sections are present (heading-based detection). Missing sections are handled gracefully.
- **Role match score** – weighted share of a role's skills found in the resume (core 60% · advanced 30% · soft 10%).
- **Job description matching** – paste a job posting; the app lists matched and missing skills and shows `score = matched ÷ required`.
- **AI feedback** – summary, strengths, weaknesses and rewrites of weak bullet points from one LLM call. Output is validated; if the AI step fails, the rest of the analysis still works.
- **Resume checklist** – rule-based tips (missing sections, length, metrics, action verbs).
- **History** – analyses are stored in MongoDB; view and delete them. The uploaded file and the full resume text are **not** stored.

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router 6, Axios, plain CSS |
| Backend | Node.js (≥ 18.17), Express 4 |
| Database | MongoDB, Mongoose 8 |
| Parsing | `pdf-parse` (PDF), `mammoth` (DOCX), `multer` (uploads, in-memory) |
| AI | Anthropic Messages API, called with Node's built-in `fetch` (no SDK) |
| Tests | Node's built-in test runner (`node --test`) |

## Architecture

```
React (CRA, :3000) ──REST/JSON──▶ Express (:5000) ──▶ MongoDB
                                     │
   POST /api/resume/upload           ├─ middleware/upload.js        multer, in-memory, size + extension filter
   (file, role, jobDescription?)     ├─ utils/textExtractor.js      signature check → pdf-parse / mammoth → clean text
                                     ├─ utils/analyzer.js           role score, suggestions   ┐ rule-based NLP,
                                     ├─ utils/skillMatcher.js       regex + aliases           │ no AI needed
                                     ├─ utils/resumeParser.js       sections, education, exp. ┘
                                     ├─ utils/jobMatcher.js         resume skills vs JD skills
                                     ├─ services/llmFeedback.js     redact → LLM → validate (never throws)
                                     └─ middleware/errorHandler.js  one place that turns errors into JSON
```

Request flow for an upload: validate input → extract text → rule-based analysis → (optional) job description match → LLM feedback → save results → return the saved document.

### How the scores work

- **Role match score** = `60% × core matched/total + 30% × advanced matched/total + 10% × soft matched/total`, using the skill lists in `backend/data/skillsDataset.js`.
- **Job match score** = `required skills from the job description that appear in the resume ÷ all skills the job description mentions`. Only skills in the built-in skill list can be detected.
- Skills are found with word-boundary regexes plus an alias list (`nodejs` → node.js, `k8s` → kubernetes, …). `Go` and `R` only match in proper case, so ordinary words don't count.

### Responsible AI choices

- The resume text is sent to the model **without email addresses and phone numbers**.
- The prompt treats resume and job text as untrusted data (basic prompt-injection resistance).
- The model must quote bullets exactly; any rewrite whose "original" is not really in the resume is **dropped**. Rewrites use placeholders like `[X%]` instead of invented numbers.
- Output is parsed and validated (types, lengths, counts); anything unusable becomes "AI feedback unavailable" with a readable reason (not configured, timeout, rate limit, bad key, provider error, invalid response).
- The API key is read only from the environment, never logged and never sent to the browser.

## Installation & setup

**Prerequisites:** Node.js ≥ 18.17, a running MongoDB (local or Atlas URI).

```bash
git clone https://github.com/ChitrangiS/smart-resume-analyzer
cd smart-resume-analyzer/smart-resume-analyzer

# install everything (root helper + backend + frontend)
npm install
npm run install:all

# configure the backend
cp backend/.env.example backend/.env
# edit backend/.env: set MONGO_URI and (optionally) ANTHROPIC_API_KEY

# run backend (:5000) and frontend (:3000) together
npm start
```

Open http://localhost:3000. Or run them separately: `npm run start:backend` and `npm run start:frontend`.

### Environment variables (`backend/.env`)

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `PORT` | no | `5000` | Backend port |
| `MONGO_URI` | no | `mongodb://localhost:27017/smart_resume_analyzer` | MongoDB connection string |
| `CLIENT_URL` | no | `http://localhost:3000` | Allowed CORS origin |
| `ANTHROPIC_API_KEY` | no | – | Enables AI feedback. Use a placeholder in docs; never commit the real key. Without it the app works and the AI card says it is turned off. |
| `ANTHROPIC_MODEL` | no | `claude-haiku-5-5` | Model used for feedback (check the name in your Anthropic console) |
| `LLM_TIMEOUT_MS` | no | `30000` | Max wait for the AI call |

Frontend (optional, `frontend/.env`): `REACT_APP_API_URL` (default `http://localhost:5000/api`).

## API endpoints

All responses are JSON: `{ "success": true, "data": … }` or `{ "success": false, "message": "…" }`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Server and database status |
| GET | `/api/roles` | Available target roles and skill counts |
| POST | `/api/resume/upload` | `multipart/form-data`: `resume` (file), `role` (e.g. `backend`), `jobDescription` (optional, 30–10,000 chars). Analyzes and saves. Returns `201` with the saved analysis |
| GET | `/api/resume/history` | Latest 20 analyses (summary fields) |
| GET | `/api/resume/:id` | One full analysis |
| DELETE | `/api/resume/:id` | Delete an analysis |

Roles: `frontend`, `backend`, `datascience`, `devops`, `fullstack`, `mobile`.

**Status codes:** `400` bad input (no file, bad role, bad job description, malformed id) · `404` not found · `413` file over 5 MB · `415` unsupported or disguised file type · `422` unreadable/corrupt file or no extractable text · `503` database unavailable · `500` unexpected error (details are logged, never returned).

```bash
curl -F resume=@my_resume.pdf -F role=backend -F "jobDescription=$(cat job.txt)" http://localhost:5000/api/resume/upload
```

## Testing

```bash
cd backend && npm test
```

Runs unit tests (skill matching, parsing, job matching, LLM-output validation, redaction) and API integration tests. The integration tests need MongoDB (`MONGO_URI_TEST`, default `mongodb://127.0.0.1:27017/resumeiq_test`) and use a local mock of the LLM endpoint; they are skipped if MongoDB is unreachable.

## Screenshots

| Upload | Result (desktop) |
|---|---|
| ![Upload](docs/screenshots/upload-filled.png) | ![Result](docs/screenshots/result.png) |

| Result (mobile) | AI unavailable | History |
|---|---|---|
| ![Mobile](docs/screenshots/result-mobile.png) | ![AI unavailable](docs/screenshots/result-ai-unavailable.png) | ![History](docs/screenshots/history.png) |

_Screenshots use a sample resume; the AI feedback text shown is illustrative sample output._

## Known limitations

- Skill detection only knows the skills in `skillsDataset.js` (186 at the moment). Skills outside that list are not detected; extend the list and `skillAliases.js` to add more.
- Education/experience extraction relies on common section headings; unusual layouts or multi-column PDFs may extract poorly. Scanned (image-only) PDFs are rejected, there is no OCR.
- If the AI call fails, that saved analysis keeps "AI feedback unavailable" (the resume text is not kept, so it cannot be regenerated). Upload again to retry.
- There is no authentication, so all history is shared and anyone who can reach the API can call the (paid) LLM. Add authentication and rate limiting before deploying publicly.

## Project structure

```
smart-resume-analyzer/
├── backend/   config.js · app.js · server.js · routes/ · controllers/ · middleware/ · models/ · services/ · utils/ · data/ · test/
└── frontend/  src/ components/ · pages/ · utils/api.js
```

## Author

**Chitrangi Samal**
