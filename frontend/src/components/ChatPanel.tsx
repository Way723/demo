import { useState, useRef, useEffect } from 'react';
import { Message, Version } from '@/lib/client';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ArrowLeft, Send, History, Loader2, AlertCircle, LogIn } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

interface ChatPanelProps {
  messages: Message[];
  loading: boolean;
  generating: boolean;
  error: string | null;
  onSendMessage: (content: string) => void;
  onBack: () => void;
  projectName: string;
  versions: Version[];
  onRollback: (versionId: number) => void;
  isDemoMode?: boolean;
  authRequired?: boolean;
  onReauth?: () => void;
  streamingContent?: string;
  generationPart?: number;
  totalParts?: number;
}

export function ChatPanel({
  messages,
  loading,
  generating,
  error,
  onSendMessage,
  onBack,
  projectName,
  versions,
  onRollback,
  isDemoMode = false,
  authRequired = false,
  onReauth,
  streamingContent = '',
  generationPart = 0,
  totalParts = 0,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, generating, streamingContent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || generating) return;
    onSendMessage(input.trim());
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // Auto-resize
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
  };

  return (
    <div className="h-full flex flex-col bg-slate-900/50">
      {/* Header */}
      <div className="p-3 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={onBack}
            className="h-7 w-7 p-0 text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm font-medium text-slate-200 truncate">{projectName}</span>
        </div>

        {/* Version History */}
        <Sheet>
          <SheetTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-slate-400 hover:text-white gap-1"
              disabled={versions.length === 0}
            >
              <History className="w-3.5 h-3.5" />
              <span className="text-xs">{versions.length}</span>
            </Button>
          </SheetTrigger>
          <SheetContent className="bg-slate-900 border-slate-700">
            <SheetHeader>
              <SheetTitle className="text-white">Version History</SheetTitle>
            </SheetHeader>
            <div className="mt-4 space-y-2">
              {versions.map((version) => (
                <div
                  key={version.id}
                  className="p-3 rounded-lg bg-slate-800/50 border border-slate-700 hover:border-indigo-500/50 cursor-pointer transition-colors"
                  onClick={() => onRollback(version.id)}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-indigo-400">v{version.version_number}</span>
                    <span className="text-xs text-slate-500">
                      {new Date(version.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 mt-1 truncate">{version.message}</p>
                </div>
              ))}
              {versions.length === 0 && (
                <p className="text-sm text-slate-500 text-center py-4">No versions yet</p>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Auth Required Banner */}
      {authRequired && (
        <div className="px-3 py-3 bg-red-900/30 border-b border-red-800/40 flex items-center gap-3 shrink-0">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <p className="text-xs text-red-300 flex-1">Session expired. Sign in to continue using AI.</p>
          <Button
            size="sm"
            onClick={onReauth}
            className="h-7 px-3 bg-red-600 hover:bg-red-500 text-white text-xs gap-1 shrink-0"
          >
            <LogIn className="w-3 h-3" />
            Sign In
          </Button>
        </div>
      )}

      {/* Error Banner */}
      {error && !authRequired && (
        <div className="px-3 py-2 bg-red-900/20 border-b border-red-800/30 flex items-start gap-2 shrink-0">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs text-red-300 flex-1">{error}</p>
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-500" />
            </div>
          ) : messages.length === 0 && !generating ? (
            <div className="text-center py-12 px-4">
              <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Send className="w-5 h-5 text-indigo-400" />
              </div>
              <p className="text-sm text-slate-400 mb-2">Start a conversation</p>
              <p className="text-xs text-slate-600">
                Describe what you want to build and AI will generate the code.
              </p>
              {isDemoMode && !authRequired && (
                <p className="text-xs text-amber-400/80 mt-2 px-3 py-1.5 bg-amber-900/20 rounded-lg border border-amber-800/30">
                  ⚡ Demo mode — templates will be used instead of AI generation
                </p>
              )}
              <div className="mt-4 space-y-2">
                {['Build a todo app with dark theme', 'Create a landing page for a SaaS product', 'Make a calculator with modern UI'].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setInput(suggestion)}
                    className="block w-full text-left text-xs text-slate-400 hover:text-indigo-300 p-2 rounded-lg hover:bg-slate-800/50 transition-colors"
                  >
                    &quot;{suggestion}&quot;
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${
                    message.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : message.content.includes('⚠️')
                        ? 'bg-red-900/30 text-red-200 border border-red-800/40'
                        : 'bg-slate-800 text-slate-200 border border-slate-700'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{message.content}</p>
                </div>
              </div>
            ))
          )}

          {/* Streaming response — typewriter effect */}
          {generating && streamingContent && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-xl px-4 py-2.5 text-sm bg-slate-800 text-slate-200 border border-slate-700">
                <p className="whitespace-pre-wrap break-words">
                  {streamingContent}
                  <span className="inline-block w-2 h-4 ml-0.5 bg-indigo-400 animate-pulse align-text-bottom" />
                </p>
              </div>
            </div>
          )}

          {/* Generating indicator (no streaming content yet) */}
          {generating && !streamingContent && (
            <div className="flex justify-start">
              <div className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 flex items-center gap-2">
                <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                <span className="text-sm text-slate-400">Thinking...</span>
              </div>
            </div>
          )}

          {/* Multi-part generation progress */}
          {generating && generationPart > 1 && (
            <div className="flex justify-start">
              <div className="bg-indigo-900/30 border border-indigo-700/40 rounded-lg px-3 py-1.5 flex items-center gap-2">
                <Loader2 className="w-3 h-3 text-indigo-400 animate-spin" />
                <span className="text-xs text-indigo-300">
                  Generating part {generationPart}{totalParts > 0 ? ` of ~${totalParts}` : ''}...
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="p-3 border-t border-slate-800 shrink-0">
        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you want to build..."
            className="flex-1 resize-none bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50 min-h-[40px] max-h-[150px]"
            rows={1}
            disabled={generating}
          />
          <Button
            type="submit"
            size="sm"
            disabled={!input.trim() || generating}
            className="h-10 w-10 p-0 bg-indigo-600 hover:bg-indigo-700 rounded-xl shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}