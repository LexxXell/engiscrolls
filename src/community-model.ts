export const site = 'https://patternity.github.io/engiscrolls/';
export const communityTopic = 'engiscrolls';
export const githubLogin = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
export const githubRepository = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
export const scrollIdentifier = /^[1-9][0-9]{0,15}\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function scrollTopic(id: string) {
  if (!scrollIdentifier.test(id) || id.length > 100) throw new Error('Invalid Scroll identifier');
  const normal = 'engiscroll-' + id.replace('/', '-');
  if (normal.length <= 50) return normal;
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
  return 'engiscroll-h-' + Array.from(new Uint8Array(bytes).slice(0, 18), byte => byte.toString(16).padStart(2, '0')).join('');
}

export const githubDiscovery = (topic: string) =>
  'https://github.com/search?type=repositories&q=' + encodeURIComponent('topic:' + topic + ' is:public fork:true');

export interface CommunityRepo {
  id: number;
  name: string;
  ownerId: number;
  description: string | null;
  language: string | null;
  stars: number | null;
  forks: number | null;
  updated: string;
  license: string | null;
  topics: string[];
  issues: boolean;
  discussions: boolean | null;
}

export interface CommunityAuthor {
  id: number;
  login: string;
  kind: 'User' | 'Organization';
  name: string | null;
  bio: string | null;
  publicRepos: number | null;
  followers: number | null;
}

export interface ProjectIndex {
  status: 'available' | 'partial' | 'unavailable';
  projects: CommunityRepo[];
}

export interface CommunitySnapshot {
  version: 1;
  generatedAt: string;
  projects: ProjectIndex;
  byScroll: Record<string, ProjectIndex>;
  repos: Record<string, CommunityRepo>;
  authors: Record<string, CommunityAuthor>;
}

export function projectResults(projects: CommunityRepo[], query: string, language: string, sort: string) {
  const match = query.trim().toLowerCase();
  return projects.filter(project => (!language || project.language === language) &&
    [project.name, project.description, project.language, project.license].some(value => value?.toLowerCase().includes(match)))
    .sort((a, b) => {
      const byName = a.name.localeCompare(b.name);
      if (sort === 'name') return byName;
      if (sort === 'stars') return (b.stars ?? -1) - (a.stars ?? -1) || byName;
      if (sort === 'forks') return (b.forks ?? -1) - (a.forks ?? -1) || byName;
      return b.updated.localeCompare(a.updated) || byName;
    });
}
