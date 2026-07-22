/**
 * Local storage-based database fallback when Atoms Cloud backend is unavailable.
 * Provides CRUD operations for projects, conversations, messages, and versions.
 */

export type LocalProject = {
  id: number;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
};

export type LocalConversation = {
  id: number;
  project_id: number;
  created_at: string;
};

export type LocalMessage = {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
};

export type LocalVersion = {
  id: number;
  project_id: number;
  code_content: string;
  version_number: number;
  message: string;
  created_at: string;
};

function getStore<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setStore<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data));
}

function nextId(items: { id: number }[]): number {
  if (items.length === 0) return 1;
  return Math.max(...items.map((i) => i.id)) + 1;
}

// ---- Projects ----

const PROJECTS_KEY = 'codeforge_projects';

export function queryProjects(): LocalProject[] {
  return getStore<LocalProject>(PROJECTS_KEY).sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

export function createProject(name: string, description: string): LocalProject {
  const items = getStore<LocalProject>(PROJECTS_KEY);
  const now = new Date().toISOString();
  const project: LocalProject = {
    id: nextId(items),
    name,
    description,
    created_at: now,
    updated_at: now,
  };
  items.push(project);
  setStore(PROJECTS_KEY, items);
  return project;
}

export function deleteProject(id: number): boolean {
  const items = getStore<LocalProject>(PROJECTS_KEY);
  const filtered = items.filter((p) => p.id !== id);
  setStore(PROJECTS_KEY, filtered);
  // Also delete related conversations, messages, versions
  const convs = getStore<LocalConversation>('codeforge_conversations').filter(
    (c) => c.project_id !== id
  );
  setStore('codeforge_conversations', convs);
  const convIds = new Set(convs.map((c) => c.id));
  setStore(
    'codeforge_messages',
    getStore<LocalMessage>('codeforge_messages').filter((m) => convIds.has(m.conversation_id))
  );
  setStore(
    'codeforge_versions',
    getStore<LocalVersion>('codeforge_versions').filter((v) => v.project_id !== id)
  );
  return true;
}

// ---- Conversations ----

const CONV_KEY = 'codeforge_conversations';

export function queryConversations(projectId: number): LocalConversation[] {
  return getStore<LocalConversation>(CONV_KEY).filter((c) => c.project_id === projectId);
}

export function createConversation(projectId: number): LocalConversation {
  const items = getStore<LocalConversation>(CONV_KEY);
  const conv: LocalConversation = {
    id: nextId(items),
    project_id: projectId,
    created_at: new Date().toISOString(),
  };
  items.push(conv);
  setStore(CONV_KEY, items);
  return conv;
}

// ---- Messages ----

const MSG_KEY = 'codeforge_messages';

export function queryMessages(conversationId: number): LocalMessage[] {
  return getStore<LocalMessage>(MSG_KEY)
    .filter((m) => m.conversation_id === conversationId)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

export function createMessage(
  conversationId: number,
  role: 'user' | 'assistant',
  content: string
): LocalMessage {
  const items = getStore<LocalMessage>(MSG_KEY);
  const msg: LocalMessage = {
    id: nextId(items),
    conversation_id: conversationId,
    role,
    content,
    created_at: new Date().toISOString(),
  };
  items.push(msg);
  setStore(MSG_KEY, items);
  return msg;
}

// ---- Versions ----

const VER_KEY = 'codeforge_versions';

export function queryVersions(projectId: number): LocalVersion[] {
  return getStore<LocalVersion>(VER_KEY)
    .filter((v) => v.project_id === projectId)
    .sort((a, b) => b.version_number - a.version_number);
}

export function createVersion(
  projectId: number,
  codeContent: string,
  versionNumber: number,
  message: string
): LocalVersion {
  const items = getStore<LocalVersion>(VER_KEY);
  const ver: LocalVersion = {
    id: nextId(items),
    project_id: projectId,
    code_content: codeContent,
    version_number: versionNumber,
    message,
    created_at: new Date().toISOString(),
  };
  items.push(ver);
  setStore(VER_KEY, items);
  return ver;
}