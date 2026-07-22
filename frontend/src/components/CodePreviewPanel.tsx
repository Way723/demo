import { useRef, useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Code2, Eye, Copy, Check, Maximize2 } from 'lucide-react';
import { EditorView } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { basicSetup } from 'codemirror';

/**
 * Ensures the HTML code is complete and visible when rendered.
 * Fixes common issues that cause white/blank screens:
 * - Missing closing tags (</body>, </html>)
 * - Content after </html> that could confuse the parser
 * - Missing viewport meta tag (causes tiny unreadable content on mobile)
 * - Adds a fallback visibility guarantee style
 */
function ensureVisibleHtml(html: string): string {
  let result = html.trim();

  // Remove any content after </html> (trailing AI explanation text)
  const htmlEndMatch = result.match(/<\/html>/i);
  if (htmlEndMatch && htmlEndMatch.index !== undefined) {
    result = result.substring(0, htmlEndMatch.index + '</html>'.length);
  }

  // If it doesn't start with <!DOCTYPE or <html, wrap it
  if (!result.match(/^\s*<!DOCTYPE/i) && !result.match(/^\s*<html/i)) {
    // It might be a fragment — wrap in a full document
    result = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Preview</title>
</head>
<body>
${result}
</body>
</html>`;
  }

  // Ensure closing tags exist
  if (!/<\/body>/i.test(result)) {
    const htmlCloseIdx = result.lastIndexOf('</html>');
    if (htmlCloseIdx > -1) {
      result = result.substring(0, htmlCloseIdx) + '</body>\n</html>';
    } else {
      result += '\n</body>\n</html>';
    }
  }
  if (!/<\/html>/i.test(result)) {
    result += '\n</html>';
  }

  // Inject a visibility safety net style in <head> if not already present
  // This ensures body is visible even if the AI forgot to set colors properly
  const visibilitySafetyStyle = `<style data-safety>
/* Visibility safety net — ensures content is never invisible */
body { min-height: 100vh; }
body:empty::after { content: "Loading..."; display: block; padding: 2rem; color: #333; }
</style>`;

  if (!result.includes('data-safety')) {
    const headCloseIdx = result.indexOf('</head>');
    if (headCloseIdx > -1) {
      result = result.substring(0, headCloseIdx) + visibilitySafetyStyle + '\n' + result.substring(headCloseIdx);
    }
  }

  // Ensure viewport meta exists (prevents tiny unreadable content)
  if (!result.includes('viewport')) {
    const headOpenMatch = result.match(/<head[^>]*>/i);
    if (headOpenMatch && headOpenMatch.index !== undefined) {
      const insertIdx = headOpenMatch.index + headOpenMatch[0].length;
      result = result.substring(0, insertIdx) + '\n<meta name="viewport" content="width=device-width, initial-scale=1.0">' + result.substring(insertIdx);
    }
  }

  return result;
}

interface CodePreviewPanelProps {
  code: string;
  onCodeChange: (code: string) => void;
  activeView: 'code' | 'preview';
  onViewChange: (view: 'code' | 'preview') => void;
  isStreaming?: boolean;
}

export function CodePreviewPanel({ code, onCodeChange, activeView, onViewChange, isStreaming = false }: CodePreviewPanelProps) {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const onCodeChangeRef = useRef(onCodeChange);

  // Keep the callback ref updated
  useEffect(() => {
    onCodeChangeRef.current = onCodeChange;
  }, [onCodeChange]);

  // Initialize or destroy CodeMirror based on whether code exists
  const initEditor = useCallback(() => {
    if (!editorContainerRef.current) return;

    // Destroy existing editor
    if (viewRef.current) {
      viewRef.current.destroy();
      viewRef.current = null;
    }

    const state = EditorState.create({
      doc: code,
      extensions: [
        basicSetup,
        html(),
        javascript(),
        oneDark,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onCodeChangeRef.current(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          '&': {
            height: '100%',
            fontSize: '13px',
            backgroundColor: '#1e293b',
          },
          '.cm-scroller': {
            overflow: 'auto',
          },
          '.cm-content': {
            fontFamily: '"JetBrains Mono", "Fira Code", monospace',
            caretColor: '#e2e8f0',
          },
          '.cm-gutters': {
            backgroundColor: '#1e293b',
            borderRight: '1px solid #334155',
          },
          '.cm-activeLineGutter': {
            backgroundColor: '#334155',
          },
          '.cm-activeLine': {
            backgroundColor: '#334155',
          },
        }),
        EditorView.editable.of(true),
      ],
    });

    const view = new EditorView({
      state,
      parent: editorContainerRef.current,
    });

    viewRef.current = view;

    // Force a layout recalculation after creation
    requestAnimationFrame(() => {
      if (viewRef.current) {
        viewRef.current.requestMeasure();
      }
    });
  }, [code]);

  // Initialize editor when code first becomes available or when container mounts
  useEffect(() => {
    if (code && editorContainerRef.current && !viewRef.current) {
      initEditor();
    }

    return () => {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!code]);

  // Update editor content when code changes externally
  useEffect(() => {
    if (viewRef.current && code) {
      const currentContent = viewRef.current.state.doc.toString();
      if (currentContent !== code) {
        viewRef.current.dispatch({
          changes: { from: 0, to: currentContent.length, insert: code },
        });
      }
    }
  }, [code]);

  // Refresh CodeMirror layout when switching to code tab
  useEffect(() => {
    if (activeView === 'code') {
      if (viewRef.current) {
        // Use multiple requestAnimationFrame to ensure DOM has settled
        requestAnimationFrame(() => {
          if (viewRef.current) {
            viewRef.current.requestMeasure();
            requestAnimationFrame(() => {
              if (viewRef.current) {
                viewRef.current.focus();
              }
            });
          }
        });
      } else if (code && editorContainerRef.current) {
        // Editor hasn't been initialized yet, do it now
        initEditor();
      }
    }
  }, [activeView, code, initEditor]);

  // Update iframe preview with sanitized HTML
  useEffect(() => {
    if (iframeRef.current && code && activeView === 'preview') {
      // Sanitize and ensure the HTML is renderable
      const sanitizedCode = ensureVisibleHtml(code);
      const blob = new Blob([sanitizedCode], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      iframeRef.current.src = url;
      return () => URL.revokeObjectURL(url);
    }
  }, [code, activeView]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`h-full flex flex-col bg-slate-950 ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}>
      {/* Toolbar */}
      <div className="h-10 border-b border-slate-800 flex items-center justify-between px-3 shrink-0 bg-slate-900/50">
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onViewChange('code')}
            className={`h-7 px-2.5 text-xs gap-1.5 ${
              activeView === 'code'
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Code
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onViewChange('preview')}
            className={`h-7 px-2.5 text-xs gap-1.5 ${
              activeView === 'preview'
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </Button>
          {isStreaming && (
            <span className="ml-2 text-xs text-indigo-400 flex items-center gap-1">
              <span className="inline-block w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse" />
              Generating...
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={handleCopy}
            className="h-7 px-2 text-slate-400 hover:text-white"
            disabled={!code}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="h-7 px-2 text-slate-400 hover:text-white"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden relative">
        {!code ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <div className="w-16 h-16 bg-slate-800/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Code2 className="w-7 h-7 text-slate-600" />
              </div>
              <p className="text-sm text-slate-500">No code generated yet</p>
              <p className="text-xs text-slate-600 mt-1">
                Start a conversation to generate code
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Code Editor - shown/hidden via display to avoid layout issues */}
            <div
              ref={editorContainerRef}
              className="absolute inset-0"
              style={{
                display: activeView === 'code' ? 'block' : 'none',
              }}
            />

            {/* Preview */}
            <div
              className="absolute inset-0"
              style={{
                display: activeView === 'preview' ? 'block' : 'none',
              }}
            >
              <iframe
                ref={iframeRef}
                className="w-full h-full bg-white"
                sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
                title="Preview"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}