export interface Entry {
  schemaVersion: 1;
  id: string;
  owner: { githubId: number; login: string };
  source: { repository: string; repositoryId: number; revision: string; metadataPath: string; contentPath: string };
}

export interface Metadata {
  specVersion: '1.0.0';
  id: string;
  title: string;
  summary: string;
  description?: string;
  version: string;
  authors: string[];
  categories: string[];
  tags?: string[];
  license: string;
  type: string;
  difficulty?: string;
  platforms?: string[];
  prerequisites?: string[];
  hardware?: string[];
  software?: string[];
  agentEnvironments?: string[];
  permissions?: string[];
  deliverables?: string[];
  limitations?: string[];
  links?: { label: string; url: string }[];
  maturity?: string;
  validationClaims?: string[];
}

export interface Scroll {
  entry: Entry;
  metadata: Metadata;
  markdown: string;
  sha256: string;
  signer: string;
  approval?: string;
}

export interface Catalog {
  schemaVersion: 1;
  scrolls: Scroll[];
}

export const registry = 'https://github.com/Patternity/engiscrolls';

export const initialCategories = [
  'Software Engineering', 'Hardware Engineering', 'Networking', 'System Administration',
  'Smart Home', 'Embedded Systems', 'Game Development', 'Game Integration',
  'Artificial Intelligence', 'Research', 'Developer Tools', 'Security', 'Troubleshooting',
];
