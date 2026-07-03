// Datos estáticos que alimentan la navegación, la portada y algunos bloques
// visuales. Se usan cuando el contenido no depende del backend.
export const siteData = {
  navigation: [
    { href: '/', label: 'Publications' },
    { href: '/estadisticas', label: 'Statistics' },
    { href: '/nuestros-academicos', label: 'Our Academics' }
  ],
  hero: {
    eyebrow: 'Digital academic portal',
    title: 'A more solid, faster and scalable web experience.',
    description:
      'The old static structure was migrated to an app with Next.js and Node.js, real routes, centralized data and a more editorial interface.',
    metrics: [
      { value: '3', label: 'Public routes' },
      { value: '1', label: 'Node API' },
      { value: '100%', label: 'Responsive' }
    ]
  },
  publications: [
    {
      title: 'Hacking and Operating Systems',
      owner: 'Carlos Manzano',
      date: '2026-04-15',
      badge: 'New',
      summary: 'Work focused on hacking techniques and operating system concepts.',
      stat: '',
      tone: 'indigo'
    },
    {
      title: 'Software Architecture',
      owner: 'Daniel San Martín',
      date: '2026-04-12',
      badge: 'UI',
      summary: 'Software architecture-focused work designed to improve structure and maintainability.',
      stat: '',
      tone: 'sky'
    },
    {
      title: 'Architecture',
      owner: 'Eric Ross',
      date: '2026-04-18',
      badge: 'App',
      summary: 'Architecture-focused work centered on structure, scalability, and maintainability.',
      stat: '',
      tone: 'rose'
    },
    {
      title: 'Website Redesign',
      owner: 'Paul Leger',
      date: '2026-04-20',
      badge: 'Web',
      summary: 'Front redesign for cleaner reading and a layout prepared to scale.',
      stat: '',
      tone: 'emerald'
    },
    {
      title: 'Hacking and Operating Systems',
      owner: 'Carlos Manzano',
      date: '2026-04-10',
      badge: 'API',
      summary: 'Work focused on hacking techniques and operating system concepts.',
      stat: '',
      tone: 'violet'
    },
    {
      title: 'Statistics and Data Analysis',
      owner: 'Carlos Monardes',
      date: '2026-04-22',
      badge: 'Data',
      summary: 'Statistics-oriented work focused on data analysis and reporting.',
      stat: '',
      tone: 'amber'
    }
  ],
  statistics: [
    {
      title: 'Daily report',
      owner: 'Operations',
      date: '2026-04-09',
      badge: 'Today',
      summary: 'Overall status, critical milestones and a quick read of the day progress.',
      stat: '',
      tone: 'amber'
    },
    {
      title: 'Incidents',
      owner: 'Support',
      date: '2026-04-08',
      badge: '7',
      summary: 'Events log with priority and follow-up to reduce response times.',
      stat: '',
      tone: 'rose'
    },
    {
      title: 'Evidence',
      owner: 'Quality',
      date: '2026-04-07',
      badge: 'Photo',
      summary: 'Visual validation panel to document deliverables and operational closures.',
      stat: '',
      tone: 'sky'
    }
  ],
  profile: {
    name: 'Branco',
    role: 'Student',
    bio: 'Work profile focused on frontend development, product structure and interface prototyping with emphasis on visual clarity.',
    avatar: '/assets/images/profile/mi-foto.png',
    summaryImage: '/assets/images/profile/glup.png',
    channels: [
      { label: 'ORCID', href: '#' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/branco-abalos/' },
      { label: 'Google Scholar', href: '#' },
      { label: 'Institutional email', href: '#' }
    ],
    metrics: [
      { value: '24', label: 'Publications' },
      { value: '8', label: 'Research topics' },
      { value: '12', label: 'Associated projects' },
      { value: '340', label: 'Citations' }
    ],
    themes: ['Software Architecture', 'Information Systems', 'Educational Innovation']
  }
};

// Helper compartido para mostrar fechas en un formato legible.
export function formatDate(dateString) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(dateString));
}