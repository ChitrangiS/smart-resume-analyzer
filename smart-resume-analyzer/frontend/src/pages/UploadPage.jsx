import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { uploadResume, fetchRoles, getErrorMessage } from "../utils/api";
import "./UploadPage.css";

const MAX_SIZE_MB = 5;
const ALLOWED = ["pdf", "docx", "txt"];
const JD_MIN = 30;
const JD_MAX = 10000;

export default function UploadPage() {
  const navigate = useNavigate();
  const fileRef = useRef();

  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState("");
  const [file, setFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("idle"); // idle | uploading | analyzing

  useEffect(() => {
    fetchRoles()
      .then((r) => {
        setRoles(r.data.data);
        if (r.data.data.length) setSelectedRole(r.data.data[0].key);
      })
      .catch((err) => setError(getErrorMessage(err, "Could not load job roles.")));
  }, []);

  const handleFile = (f) => {
    if (!f) return;
    const ext = f.name.split(".").pop().toLowerCase();
    if (!ALLOWED.includes(ext)) return setError("Unsupported file type. Please upload a PDF, DOCX or TXT file.");
    if (f.size === 0) return setError("That file is empty.");
    if (f.size > MAX_SIZE_MB * 1024 * 1024) return setError(`File is too large. Maximum size is ${MAX_SIZE_MB} MB.`);
    setError("");
    setFile(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  };

  const jdLength = jobDescription.trim().length;
  const jdInvalid = jdLength > 0 && (jdLength < JD_MIN || jdLength > JD_MAX);

  const handleSubmit = async () => {
    if (!file || !selectedRole || uploading) return;
    if (jdInvalid) return setError(`The job description must be between ${JD_MIN} and ${JD_MAX} characters, or left empty.`);
    setUploading(true);
    setStage("uploading");
    setProgress(0);
    setError("");

    try {
      const res = await uploadResume(file, selectedRole, jobDescription, (p) => {
        setProgress(p);
        if (p === 100) setStage("analyzing");
      });
      navigate(`/result/${res.data.data._id}`);
    } catch (err) {
      setError(getErrorMessage(err, "Upload failed. Please try again."));
      setStage("idle");
      setUploading(false);
    }
  };

  const selectedRoleData = roles.find((r) => r.key === selectedRole);
  const openPicker = () => !file && fileRef.current?.click();

  return (
    <div className="upload-page">
      <div className="container">
        <header className="upload-hero">
          <h1 className="upload-hero__title">How well does your resume fit the role?</h1>
          <p className="upload-hero__sub">
            Upload your resume, choose a target role and optionally paste a job description. You'll get a skill
            match, the details we extracted and AI feedback on your wording.
          </p>
        </header>

        <div className="upload-card">
          <div
            className={`dropzone ${dragging ? "dragging" : ""} ${file ? "has-file" : ""}`}
            onDrop={onDrop}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onClick={openPicker}
            onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !file) { e.preventDefault(); openPicker(); } }}
            role={file ? undefined : "button"}
            tabIndex={file ? -1 : 0}
            aria-label={file ? undefined : "Choose a resume file to upload"}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => handleFile(e.target.files[0])}
            />
            {file ? (
              <div className="dropzone__file">
                <span className="dropzone__badge">{file.name.split(".").pop().toUpperCase()}</span>
                <div className="dropzone__file-info">
                  <span className="dropzone__filename">{file.name}</span>
                  <span className="dropzone__filesize">{(file.size / 1024).toFixed(1)} KB</span>
                </div>
                <button
                  type="button"
                  className="dropzone__remove"
                  aria-label="Remove file"
                  disabled={uploading}
                  onClick={(e) => { e.stopPropagation(); setFile(null); setError(""); if (fileRef.current) fileRef.current.value = ""; }}
                >✕</button>
              </div>
            ) : (
              <div className="dropzone__prompt">
                <div className="dropzone__icon">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="dropzone__text">
                  <strong>Drop your resume here</strong><br />
                  <span>or click to browse</span>
                </p>
                <p className="dropzone__hint">PDF, DOCX or TXT, up to {MAX_SIZE_MB} MB</p>
              </div>
            )}
          </div>

          <div className="role-section">
            <label className="role-section__label" id="role-label">Target role</label>
            <div className="role-grid" role="radiogroup" aria-labelledby="role-label">
              {roles.map((r) => (
                <button
                  type="button"
                  key={r.key}
                  role="radio"
                  aria-checked={selectedRole === r.key}
                  className={`role-chip ${selectedRole === r.key ? "selected" : ""}`}
                  onClick={() => setSelectedRole(r.key)}
                >
                  <span className="role-chip__title">{r.title}</span>
                  <span className="role-chip__count">{r.coreSkillCount + r.advancedSkillCount + r.softSkillCount} skills</span>
                </button>
              ))}
            </div>
            {selectedRoleData && (
              <div className="role-detail">
                <span>Core: <strong>{selectedRoleData.coreSkillCount}</strong></span>
                <span>Advanced: <strong>{selectedRoleData.advancedSkillCount}</strong></span>
                <span>Soft: <strong>{selectedRoleData.softSkillCount}</strong></span>
              </div>
            )}
          </div>

          <div className="jd-section">
            <label className="role-section__label" htmlFor="jd">
              Job description <span className="jd-optional">(optional)</span>
            </label>
            <textarea
              id="jd"
              className={`jd-input ${jdInvalid ? "invalid" : ""}`}
              rows={6}
              placeholder="Paste the job posting to see which required skills your resume covers and which are missing."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              disabled={uploading}
            />
            <div className={`jd-count ${jdInvalid ? "invalid" : ""}`}>
              {jdLength.toLocaleString()} / {JD_MAX.toLocaleString()} characters
              {jdLength > 0 && jdLength < JD_MIN && ` (at least ${JD_MIN} needed)`}
            </div>
          </div>

          {error && <div className="upload-error" role="alert">{error}</div>}

          <button
            type="button"
            className={`upload-btn ${uploading ? "loading" : ""}`}
            onClick={handleSubmit}
            disabled={!file || !selectedRole || uploading || jdInvalid}
          >
            {uploading ? (
              <>
                <span className="upload-btn__spinner" />
                {stage === "analyzing" ? "Analyzing… AI feedback can take up to 30 seconds" : `Uploading… ${progress}%`}
              </>
            ) : (
              "Analyze resume"
            )}
          </button>

          {uploading && (
            <div className="upload-progress-track" aria-hidden="true">
              <div className="upload-progress-fill" style={{ width: `${progress}%` }} />
            </div>
          )}
          <p className="card__note upload-privacy">
            Your file is read in memory and not saved. Only the analysis results are stored. Email and phone numbers
            are removed before text is sent to the AI service.
          </p>
        </div>

        <div className="upload-features">
          {[
            { title: "Role match score", desc: "Keyword overlap with the role's skills" },
            { title: "Job description match", desc: "Matched and missing skills for a specific job" },
            { title: "AI feedback", desc: "Strengths, gaps and stronger bullet points" },
          ].map((f) => (
            <div key={f.title} className="feature-chip">
              <div>
                <div className="feature-chip__title">{f.title}</div>
                <div className="feature-chip__desc">{f.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
