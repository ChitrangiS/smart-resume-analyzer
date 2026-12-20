import React from "react";
import "./ExtractedInfo.css";

function Block({ title, items, emptyText }) {
  return (
    <div className="extracted__block">
      <h4 className="extracted__h">{title}</h4>
      {items.length ? (
        <ul className="extracted__list">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
      ) : (
        <p className="extracted__empty">{emptyText}</p>
      )}
    </div>
  );
}

export default function ExtractedInfo({ detectedSkills = [], education = [], experience = [] }) {
  return (
    <section className="card extracted" aria-labelledby="ex-title">
      <h3 id="ex-title" className="card__title">What we found in your resume</h3>

      <div className="extracted__block">
        <h4 className="extracted__h">Skills detected ({detectedSkills.length})</h4>
        {detectedSkills.length ? (
          <div className="extracted__chips">{detectedSkills.map((s) => <span key={s} className="chip">{s}</span>)}</div>
        ) : (
          <p className="extracted__empty">No known skills were detected. Add a clear Skills section listing your technologies.</p>
        )}
      </div>

      <div className="extracted__cols">
        <Block title="Education" items={education} emptyText="No education details detected. Add your degree, institution and year." />
        <Block title="Experience" items={experience} emptyText="No Experience or Internships section detected. If you have none, describe your projects." />
      </div>
      <p className="card__note">Lines are copied from your resume as written. Detection relies on common section headings.</p>
    </section>
  );
}
