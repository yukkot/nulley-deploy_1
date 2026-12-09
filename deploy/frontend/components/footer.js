const DEVELOPERS = [
  {
    name: 'Javier Catalán',
    github: 'https://github.com/Javiercatalanv',
    linkedin: 'https://www.linkedin.com/in/javiercatalanv/',
  },
  {
    name: 'Branco Ábalos',
    github: 'https://github.com/yukkot',
    linkedin: 'https://www.linkedin.com/in/branco-abalos/',
  },
  {
    name: 'Claudio Palta',
    github: 'https://github.com/yPalta',
    linkedin: 'https://www.linkedin.com/in/claudio-palta-contreras-96a75b381/',
  },
];

function GithubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.72-1.54-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.24 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.7 5.41-5.27 5.7.42.36.78 1.07.78 2.16 0 1.56-.01 2.82-.01 3.2 0 .3.2.66.79.55A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
    </svg>
  );
}

function LinkedinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.03-1.85-3.03-1.85 0-2.14 1.45-2.14 2.94v5.66H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.11 20.45H3.56V9h3.55v11.45Z" />
    </svg>
  );
}

export default function Footer() {
  return (
    <div className="footer-inner">
      <p className="footer-eyebrow">Investigación EIC — Academic portal</p>
      <p className="footer-attribution">
        Journal Impact Factor (JIF) and JCR quartiles: Journal Citation Reports™, Clarivate.
      </p>
      <div className="footer-devs">
        {DEVELOPERS.map((dev) => (
          <div key={dev.name} className="footer-dev">
            <span className="footer-dev-name">{dev.name}</span>
            <span className="footer-dev-links">
              <a href={dev.github} target="_blank" rel="noopener noreferrer" title={`${dev.name} on GitHub`}>
                <GithubIcon />
              </a>
              <a href={dev.linkedin} target="_blank" rel="noopener noreferrer" title={`${dev.name} on LinkedIn`}>
                <LinkedinIcon />
              </a>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}