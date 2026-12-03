/**
 * Escape HTML special characters to prevent HTML/XSS injection in outbound emails.
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildWelcomeEmail({ fullName }) {
  const safeName = escapeHtml(fullName);
  const subject = 'Welcome to FolioCraft';
  const text = `Hi ${fullName},\n\nWelcome to FolioCraft! Your account is ready. You can now create, organize, print, and share your resumes.\n\nBest,\nFolioCraft`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto; padding: 32px 24px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h1 style="font-size: 20px; font-weight: 700; margin: 0 0 12px;">Welcome to FolioCraft, ${safeName}</h1>
      <p style="font-size: 15px; line-height: 1.6; color: #475569; margin: 0 0 16px;">
        Your account has been created. You can now build multiple structured resumes, switch editorial templates, export print-ready PDFs, and email resumes directly from your workspace.
      </p>
      <p style="font-size: 13px; color: #64748b; margin: 24px 0 0; border-top: 1px solid #e2e8f0; padding-top: 16px;">
        FolioCraft Resume Studio
      </p>
    </div>
  `;
  return { subject, text, html };
}

export function buildResumeEmail({ resume, senderName, customMessage }) {
  const p = resume.personalInfo || {};
  const fullName = p.fullName || senderName || 'Candidate';
  const safeFullName = escapeHtml(fullName);
  const safeJobTitle = escapeHtml(p.jobTitle);
  const safeSummary = escapeHtml(resume.profileSummary);
  const safeMessage = escapeHtml(customMessage);

  const contactItems = [p.email, p.phone, p.location, p.website, p.linkedin]
    .filter(Boolean)
    .map((item) => escapeHtml(item))
    .join(' · ');

  const experienceHtml = (resume.experience || [])
    .map(
      (exp) => `
      <div style="margin-bottom: 14px;">
        <div style="font-weight: 600; color: #0f172a; font-size: 14px;">
          ${escapeHtml(exp.position)} — ${escapeHtml(exp.company)}
        </div>
        <div style="font-size: 12px; color: #64748b; margin: 2px 0 6px;">
          ${escapeHtml(exp.startDate)} – ${exp.current ? 'Present' : escapeHtml(exp.endDate)}${exp.location ? ` · ${escapeHtml(exp.location)}` : ''}
        </div>
        ${exp.description ? `<p style="font-size: 13px; line-height: 1.55; color: #334155; margin: 0; white-space: pre-line;">${escapeHtml(exp.description)}</p>` : ''}
      </div>`
    )
    .join('');

  const educationHtml = (resume.education || [])
    .map(
      (edu) => `
      <div style="margin-bottom: 10px;">
        <div style="font-weight: 600; color: #0f172a; font-size: 14px;">
          ${escapeHtml(edu.degree)}${edu.fieldOfStudy ? `, ${escapeHtml(edu.fieldOfStudy)}` : ''}
        </div>
        <div style="font-size: 12px; color: #64748b;">
          ${escapeHtml(edu.institution)} · ${escapeHtml(edu.startDate)} – ${escapeHtml(edu.endDate)}
        </div>
        ${edu.description ? `<p style="font-size: 13px; color: #334155; margin: 4px 0 0;">${escapeHtml(edu.description)}</p>` : ''}
      </div>`
    )
    .join('');

  const skillsText = (resume.skills || []).join(', ');
  const languagesText = (resume.languages || [])
    .map((l) => `${l.name}${l.proficiency ? ` (${l.proficiency})` : ''}`)
    .join(', ');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 720px; margin: 0 auto; padding: 28px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
      ${
        safeMessage
          ? `<div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px 16px; margin-bottom: 24px; font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-line;">${safeMessage}</div>`
          : ''
      }
      <div style="border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px;">
        <h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #0f172a;">${safeFullName}</h1>
        ${safeJobTitle ? `<div style="font-size: 15px; color: #1e40af; font-weight: 500; margin-top: 4px;">${safeJobTitle}</div>` : ''}
        ${contactItems ? `<div style="font-size: 12px; color: #475569; margin-top: 8px;">${contactItems}</div>` : ''}
      </div>

      ${
        safeSummary
          ? `<div style="margin-bottom: 20px;">
              <h2 style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #0f172a; margin: 0 0 8px;">Profile Summary</h2>
              <p style="font-size: 14px; line-height: 1.6; color: #334155; margin: 0; white-space: pre-line;">${safeSummary}</p>
            </div>`
          : ''
      }

      ${
        experienceHtml
          ? `<div style="margin-bottom: 20px;">
              <h2 style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #0f172a; margin: 0 0 10px;">Experience</h2>
              ${experienceHtml}
            </div>`
          : ''
      }

      ${
        educationHtml
          ? `<div style="margin-bottom: 20px;">
              <h2 style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #0f172a; margin: 0 0 10px;">Education</h2>
              ${educationHtml}
            </div>`
          : ''
      }

      ${
        skillsText
          ? `<div style="margin-bottom: 16px;">
              <h2 style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #0f172a; margin: 0 0 6px;">Skills</h2>
              <p style="font-size: 13px; color: #334155; margin: 0;">${escapeHtml(skillsText)}</p>
            </div>`
          : ''
      }

      ${
        languagesText
          ? `<div>
              <h2 style="font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #0f172a; margin: 0 0 6px;">Languages</h2>
              <p style="font-size: 13px; color: #334155; margin: 0;">${escapeHtml(languagesText)}</p>
            </div>`
          : ''
      }
    </div>
  `;

  const textParts = [
    customMessage ? `${customMessage}\n\n---\n` : '',
    `${fullName}${p.jobTitle ? ` — ${p.jobTitle}` : ''}`,
    [p.email, p.phone, p.location, p.website, p.linkedin].filter(Boolean).join(' | '),
    resume.profileSummary ? `\nPROFILE SUMMARY\n${resume.profileSummary}` : '',
    (resume.experience || []).length
      ? `\nEXPERIENCE\n${resume.experience
          .map(
            (e) =>
              `• ${e.position} at ${e.company} (${e.startDate} – ${e.current ? 'Present' : e.endDate})\n  ${e.description || ''}`
          )
          .join('\n')}`
      : '',
    (resume.education || []).length
      ? `\nEDUCATION\n${resume.education
          .map((ed) => `• ${ed.degree} ${ed.fieldOfStudy ? `in ${ed.fieldOfStudy}` : ''} — ${ed.institution} (${ed.startDate} – ${ed.endDate})`)
          .join('\n')}`
      : '',
    skillsText ? `\nSKILLS\n${skillsText}` : '',
    languagesText ? `\nLANGUAGES\n${languagesText}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    subject: `Resume: ${fullName}${p.jobTitle ? ` — ${p.jobTitle}` : ''}`,
    html,
    text: textParts,
  };
}
