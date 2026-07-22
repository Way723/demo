# CodeForge AI

An Atoms-like web application demo that enables AI-driven code generation with real-time preview. Users can create projects, describe what they want to build via conversational chat, and the AI generates HTML/CSS/JS code displayed in a live iframe preview.

## ✨ Features

- **User Authentication** - Secure registration, login, and logout via Supabase Auth
- **Project Management** - Create, list, and delete projects with descriptions
- **Conversational Code Generation** - Multi-turn chat interface to describe what you want to build
- **AI-Powered Code Generation** - Claude API integration via Supabase Edge Function
- **Code Editor** - CodeMirror 6 with syntax highlighting (HTML/JS), One Dark theme, and manual editing
- **Live Preview** - iframe sandbox for real-time rendering of generated web applications
- **Version History** - Track all code versions with rollback capability
- **Responsive Split-Panel Layout** - Resizable panels similar to Atoms IDE experience

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite |
| UI | Tailwind CSS, shadcn/ui |
| Code Editor | CodeMirror 6 |
| Backend | Supabase (Auth, PostgreSQL, Edge Functions) |
| AI | Claude API (Anthropic) |
| Preview | iframe sandbox with Blob URLs |

## 📁 Project Structure

```
src/
├── App.tsx                    # Router setup with AuthProvider
├── main.tsx                   # Entry point
├── contexts/
│   └── AuthContext.tsx        # Auth state management (Supabase)
├── hooks/
│   ├── useProjects.ts        # Project CRUD operations
│   └── useConversation.ts    # Messages, versions, AI generation
├── pages/
│   ├── Index.tsx             # Auth gate (redirects based on auth state)
│   ├── Auth.tsx              # Login/Signup with dark theme
│   ├── Dashboard.tsx         # Main workspace with split panels
│   ├── AuthCallback.tsx      # OAuth callback handler
│   └── AuthError.tsx         # Auth error display
├── components/
│   ├── ProjectSidebar.tsx    # Project list with create/delete
│   ├── ChatPanel.tsx         # Chat interface with suggestions
│   └── CodePreviewPanel.tsx  # CodeMirror editor + iframe preview
└── lib/
    ├── supabase.ts           # Supabase client + TypeScript types
    ├── config.ts             # Runtime configuration
    └── api.ts                # API helpers
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- pnpm
- A Supabase project
- Anthropic API key (for Claude)

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/codeforge-ai.git
cd codeforge-ai
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 4. Set up Supabase database

Run the following SQL in your Supabase SQL Editor:

```sql
BEGIN;

-- Projects table
CREATE TABLE IF NOT EXISTS app_projects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS projects_user_idx ON app_projects(user_id);
ALTER TABLE app_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_manage_own_projects" ON app_projects FOR ALL USING (auth.uid() = user_id);

-- Conversations table
CREATE TABLE IF NOT EXISTS app_conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID REFERENCES app_projects(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS conversations_project_idx ON app_conversations(project_id);
ALTER TABLE app_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_manage_own_conversations" ON app_conversations FOR ALL
  USING (project_id IN (SELECT id FROM app_projects WHERE user_id = auth.uid()));

-- Messages table
CREATE TABLE IF NOT EXISTS app_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES app_conversations(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS messages_conversation_idx ON app_messages(conversation_id);
ALTER TABLE app_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_manage_own_messages" ON app_messages FOR ALL
  USING (conversation_id IN (
    SELECT c.id FROM app_conversations c
    JOIN app_projects p ON c.project_id = p.id
    WHERE p.user_id = auth.uid()
  ));

-- Versions table
CREATE TABLE IF NOT EXISTS app_versions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID REFERENCES app_projects(id) ON DELETE CASCADE NOT NULL,
  code_content TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  message TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS versions_project_idx ON app_versions(project_id);
ALTER TABLE app_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_manage_own_versions" ON app_versions FOR ALL
  USING (project_id IN (SELECT id FROM app_projects WHERE user_id = auth.uid()));

COMMIT;
```

### 5. Deploy Edge Function

Create a Supabase Edge Function named `app_generate_code` with the code generation logic that calls Claude API. Set the `ANTHROPIC_API_KEY` environment variable in your Supabase project settings.

### 6. Start development server

```bash
pnpm run dev
```

The app will be available at `http://localhost:3000`.

## 📦 Build

```bash
pnpm run build
```

## 🔧 Deployment

1. Build the project: `pnpm run build`
2. Deploy the `dist/` folder to any static hosting (Vercel, Netlify, Cloudflare Pages)
3. Set environment variables on your hosting platform
4. Ensure Supabase Edge Functions are deployed

## 🗄 Database Schema

| Table | Description |
|-------|------------|
| `app_projects` | User projects with name and description |
| `app_conversations` | Chat conversations linked to projects |
| `app_messages` | Individual messages (user/assistant) in conversations |
| `app_versions` | Code snapshots with version numbers for rollback |

## 🔐 Security

- Row Level Security (RLS) enabled on all tables
- Users can only access their own data
- API keys stored server-side in Edge Functions
- iframe sandbox restricts generated code execution

## 📄 License

MIT