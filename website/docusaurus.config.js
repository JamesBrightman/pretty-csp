/** @type {import('@docusaurus/types').Config} */
const config = {
  title: 'pretty-csp',
  tagline:
    'CSP as code. Readable, extendable, testable policies in TypeScript.',
  favicon: 'img/pretty-csp-icon.svg',
  url: 'https://jamesbrightman.github.io',
  baseUrl: '/pretty-csp/',
  organizationName: 'JamesBrightman',
  projectName: 'pretty-csp',
  trailingSlash: false,
  onBrokenLinks: 'throw',
  markdown: {
    hooks: { onBrokenMarkdownLinks: 'warn' },
  },
  presets: [
    [
      'classic',
      {
        docs: { sidebarPath: './sidebars.js' },
        blog: false,
        theme: { customCss: './src/css/custom.css' },
      },
    ],
  ],
  themes: [
    [
      require.resolve('@easyops-cn/docusaurus-search-local'),
      { hashed: true, language: ['en'], searchBarShortcutHint: false },
    ],
  ],
  themeConfig: {
    image: 'img/how-it-works.svg',
    colorMode: {
      defaultMode: 'light',
      disableSwitch: false,
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: 'pretty-csp',
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'docsSidebar',
          position: 'left',
          label: 'Docs',
        },
        { to: '/playground', label: 'Playground', position: 'left' },
        {
          href: 'https://github.com/JamesBrightman/pretty-csp',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    prism: {
      additionalLanguages: ['bash', 'json', 'typescript'],
    },
  },
};

module.exports = config;
