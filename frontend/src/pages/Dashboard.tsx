import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useProjects } from '@/hooks/useProjects';
import { useConversation } from '@/hooks/useConversation';
import { ProjectSidebar } from '@/components/ProjectSidebar';
import { ChatPanel } from '@/components/ChatPanel';
import { CodePreviewPanel } from '@/components/CodePreviewPanel';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { Project } from '@/lib/client';

export default function Dashboard() {
  const { user, signIn, logout } = useAuth();
  const { projects, loading: projectsLoading, createProject, deleteProject } = useProjects();
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [currentCode, setCurrentCode] = useState<string>('');
  const [activeView, setActiveView] = useState<'code' | 'preview'>('preview');

  const {
    messages,
    versions,
    loading: conversationLoading,
    generating,
    error: conversationError,
    lastGeneratedCode,
    isDemoMode,
    authRequired,
    streamingContent,
    streamingCode,
    generationPart,
    totalParts,
    sendMessage,
    rollbackToVersion,
  } = useConversation(selectedProject?.id || null);

  const handleSelectProject = (project: Project) => {
    setSelectedProject(project);
    setCurrentCode('');
  };

  const handleSendMessage = async (content: string) => {
    const generatedCode = await sendMessage(content);
    if (generatedCode) {
      setCurrentCode(generatedCode);
      setActiveView('preview');
    }
  };

  const handleRollback = async (versionId: number) => {
    const code = await rollbackToVersion(versionId);
    if (code) {
      setCurrentCode(code);
      setActiveView('preview');
    }
  };

  const handleCodeChange = (code: string) => {
    setCurrentCode(code);
  };

  const handleReauth = () => {
    signIn();
  };

  // Sync currentCode with lastGeneratedCode when it changes (e.g. on project switch)
  useEffect(() => {
    if (lastGeneratedCode && !currentCode) {
      setCurrentCode(lastGeneratedCode);
    }
  }, [lastGeneratedCode, currentCode]);

  // Reset code when switching projects
  useEffect(() => {
    setCurrentCode('');
  }, [selectedProject?.id]);

  // Determine the code to display: streaming code takes priority during generation
  const displayCode = generating && streamingCode ? streamingCode : currentCode;

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-white overflow-hidden">
      {/* Header */}
      <header className="h-12 border-b border-slate-800 flex items-center justify-between px-4 shrink-0 bg-slate-900/50 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
            <span className="text-xs font-bold text-white">CF</span>
          </div>
          <span className="font-semibold text-sm">CodeForge AI</span>
          {selectedProject && (
            <>
              <span className="text-slate-600 mx-1">/</span>
              <span className="text-sm text-slate-400">{selectedProject.name}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          {user?.email && <span className="text-xs text-slate-500">{user.email}</span>}
          <button
            onClick={logout}
            className="text-xs text-slate-400 hover:text-white transition-colors px-2 py-1 rounded hover:bg-slate-800"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Auth Required Banner */}
      {authRequired && (
        <div className="px-4 py-3 bg-red-900/40 border-b border-red-800/50 text-red-200 text-sm flex items-center justify-between shrink-0">
          <span>🔒 Your session has expired. Please sign in again to use the AI service.</span>
          <button
            onClick={handleReauth}
            className="ml-3 px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-xs rounded-md transition-colors shrink-0"
          >
            Sign In
          </button>
        </div>
      )}

      {/* Demo Mode Banner */}
      {isDemoMode && !authRequired && (
        <div className="px-4 py-2 bg-amber-900/30 border-b border-amber-800/50 text-amber-300 text-xs flex items-center justify-between shrink-0">
          <span>⚡ Demo mode — AI service requires authentication. Generated code is from templates, not AI.</span>
        </div>
      )}

      {/* Error Banner */}
      {conversationError && !authRequired && (
        <div className="px-4 py-2 bg-red-900/30 border-b border-red-800/50 text-red-300 text-xs flex items-center justify-between shrink-0">
          <span>{conversationError}</span>
          <button
            onClick={() => {/* Error clears on next message send */}}
            className="text-red-400 hover:text-red-200 ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal">
          {/* Left Sidebar - Projects & Chat */}
          <ResizablePanel defaultSize={35} minSize={25} maxSize={50}>
            <div className="h-full flex flex-col">
              {!selectedProject ? (
                <ProjectSidebar
                  projects={projects}
                  loading={projectsLoading}
                  onSelect={handleSelectProject}
                  onCreate={createProject}
                  onDelete={deleteProject}
                />
              ) : (
                <ChatPanel
                  messages={messages}
                  loading={conversationLoading}
                  generating={generating}
                  error={conversationError}
                  onSendMessage={handleSendMessage}
                  onBack={() => setSelectedProject(null)}
                  projectName={selectedProject.name}
                  versions={versions}
                  onRollback={handleRollback}
                  isDemoMode={isDemoMode}
                  authRequired={authRequired}
                  onReauth={handleReauth}
                  streamingContent={streamingContent}
                  generationPart={generationPart}
                  totalParts={totalParts}
                />
              )}
            </div>
          </ResizablePanel>

          <ResizableHandle className="w-px bg-slate-800 hover:bg-indigo-500 transition-colors" />

          {/* Right Panel - Code Editor & Preview */}
          <ResizablePanel defaultSize={65} minSize={40}>
            <CodePreviewPanel
              code={displayCode}
              onCodeChange={handleCodeChange}
              activeView={activeView}
              onViewChange={setActiveView}
              isStreaming={generating && !!streamingCode}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}