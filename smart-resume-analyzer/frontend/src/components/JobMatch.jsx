import React from "react";
import "./JobMatch.css";

export default function JobMatch({ jobMatch }) {
  if (!jobMatch?.provided) return null;
  const { score, requiredCount, matchedSkills = [], missingSkills = [] } = jobMatch;

  return (
    <section className="card jobmatch" aria-labelledby="jm-title">
      <div className="jobmatch__head">
        <h3 id="jm-title" className="card__title">Job description match</h3>
        {score !== null && (
          <div className="jobmatch__score">
            <span className="jobmatch__pct">{score}%</span>
            <span className="jobmatch__formula">{matchedSkills.length} of {requiredCount} required skills</span>
          </div>
        )}
      </div>

      {score === null ? (
        <p className="card__note">
          No recognizable skills were found in the job description, so no score was calculated. Try pasting the
          full requirements section.
        </p>
      ) : (
        <>
          <div className="jobmatch__cols">
            <div>
              <div className="jobmatch__label">In your resume ({matchedSkills.length})</div>
              <div className="jobmatch__chips">
                {matchedSkills.length ? matchedSkills.map((s) => <span key={s} className="chip good">{s}</span>) : <span className="card__note">None</span>}
              </div>
            </div>
            <div>
              <div className="jobmatch__label">Missing from your resume ({missingSkills.length})</div>
              <div className="jobmatch__chips">
                {missingSkills.length ? missingSkills.map((s) => <span key={s} className="chip bad">{s}</span>) : <span className="card__note">Nothing missing</span>}
              </div>
            </div>
          </div>
          <p className="card__note">
            Score = skills the job asks for that appear in your resume ÷ all skills the job asks for. Only skills from
            the app's built-in skill list are detected, so treat this as a guide. Add a missing skill only if you
            genuinely have it.
          </p>
        </>
      )}
    </section>
  );
}
