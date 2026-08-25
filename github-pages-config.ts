export type GitHubPagesConfigInput = {
  repository?: string;
  siteUrlOverride?: string;
};

export type GitHubPagesConfig = {
  siteUrl: string;
  basePath: string;
  owner: string;
  repositoryName: string;
};

const repositoryPartPattern = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;

function normalizeOverride(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('GITHUB_PAGES_SITE_URL must be an absolute HTTPS URL.');
  }

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.port
  ) {
    throw new Error('GITHUB_PAGES_SITE_URL must be a clean HTTPS URL without credentials, port, query, or hash.');
  }

  const trimmedPath = url.pathname.replace(/\/+$/, '');
  if (trimmedPath && !/^\/[A-Za-z0-9._~-]+$/.test(trimmedPath)) {
    throw new Error('GITHUB_PAGES_SITE_URL may contain only one safe deployment-path segment.');
  }

  url.pathname = trimmedPath ? `${trimmedPath}/` : '/';
  return {
    siteUrl: url.toString(),
    basePath: trimmedPath,
  };
}

export function resolveGitHubPagesConfig(input: GitHubPagesConfigInput): GitHubPagesConfig {
  const repository = input.repository?.trim() ?? '';
  const parts = repository.split('/');
  if (
    parts.length !== 2 ||
    !repositoryPartPattern.test(parts[0]) ||
    !repositoryPartPattern.test(parts[1])
  ) {
    throw new Error('GITHUB_REPOSITORY must use the owner/repository format.');
  }

  const [owner, repositoryName] = parts;
  if (input.siteUrlOverride?.trim()) {
    return {
      ...normalizeOverride(input.siteUrlOverride.trim()),
      owner,
      repositoryName,
    };
  }

  const isAccountSite = repositoryName.toLowerCase() === `${owner.toLowerCase()}.github.io`;
  const basePath = isAccountSite ? '' : `/${repositoryName}`;
  return {
    siteUrl: `https://${owner.toLowerCase()}.github.io${basePath}/`,
    basePath,
    owner,
    repositoryName,
  };
}
