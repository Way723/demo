import { useState, useEffect, useCallback, useRef } from 'react';
import { client, Message, Version } from '@/lib/client';
import { config } from '@/lib/config';
import * as localDb from '@/lib/localDb';

/**
 * Checks if the HTML content appears to be truncated.
 * Returns true if the content seems incomplete.
 */
function isHtmlTruncated(html: string): boolean {
  const trimmed = html.trim();
  if (!trimmed) return false;

  // If it starts with DOCTYPE or <html but doesn't end with </html>, it's truncated
  const hasHtmlStart = /<!DOCTYPE\s+html|<html/i.test(trimmed);
  const hasHtmlEnd = /<\/html>\s*$/i.test(trimmed);

  if (hasHtmlStart && !hasHtmlEnd) return true;

  // Check for unclosed tags that indicate truncation
  // Count opening vs closing of major structural tags
  const openBody = (trimmed.match(/<body/gi) || []).length;
  const closeBody = (trimmed.match(/<\/body>/gi) || []).length;
  if (openBody > closeBody) return true;

  const openScript = (trimmed.match(/<script/gi) || []).length;
  const closeScript = (trimmed.match(/<\/script>/gi) || []).length;
  if (openScript > closeScript) return true;

  const openStyle = (trimmed.match(/<style/gi) || []).length;
  const closeStyle = (trimmed.match(/<\/style>/gi) || []).length;
  if (openStyle > closeStyle) return true;

  // Check if it ends mid-tag or mid-attribute
  if (/<[^>]*$/.test(trimmed)) return true;

  // Check if it ends inside a string literal (odd number of unclosed quotes in last line)
  const lastLine = trimmed.split('\n').pop() || '';
  const singleQuotes = (lastLine.match(/'/g) || []).length;
  const doubleQuotes = (lastLine.match(/"/g) || []).length;
  if (singleQuotes % 2 !== 0 || doubleQuotes % 2 !== 0) return true;

  return false;
}

/**
 * Gets the last N lines of text for continuation context.
 */
function getLastLines(text: string, n: number = 10): string {
  const lines = text.split('\n');
  return lines.slice(-n).join('\n');
}

export function useConversation(projectId: number | null, _isAiAvailable: boolean = false) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [lastGeneratedCode, setLastGeneratedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  // Streaming state — partial content shown in real-time
  const [streamingContent, setStreamingContent] = useState<string>('');
  const [streamingCode, setStreamingCode] = useState<string>('');
  // Progress indicator for multi-part generation
  const [generationPart, setGenerationPart] = useState<number>(0);
  const [totalParts, setTotalParts] = useState<number>(0);

  // Refs to access latest values inside callbacks without stale closures
  const conversationIdRef = useRef<number | null>(null);
  const projectIdRef = useRef<number | null>(null);
  const versionsRef = useRef<Version[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  conversationIdRef.current = conversationId;
  projectIdRef.current = projectId;
  versionsRef.current = versions;

  const initConversation = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    setAuthRequired(false);

    try {
      const convs = localDb.queryConversations(projectId);
      let convId: number;
      if (convs.length > 0) {
        convId = convs[0].id;
      } else {
        const conv = localDb.createConversation(projectId);
        convId = conv.id;
      }
      setConversationId(convId);
      setMessages(localDb.queryMessages(convId) as Message[]);
      const projectVersions = localDb.queryVersions(projectId) as Version[];
      setVersions(projectVersions);
      if (projectVersions.length > 0) {
        setLastGeneratedCode(projectVersions[0].code_content);
      }
    } catch (err) {
      console.error('Error initializing conversation:', err);
      setError('Failed to load conversation. Please refresh the page.');
    }

    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    initConversation();
  }, [initConversation]);

  /**
   * Extract code from accumulated streaming text.
   * Tries CODE: pattern first, then raw HTML detection.
   * Handles markdown code fences and trailing text after </html>.
   */
  const extractCodeFromText = (text: string): string => {
    // Strategy 1: Look for CODE: marker
    const codeMatch = text.match(/CODE:\s*([\s\S]*)/);
    if (codeMatch) {
      let code = codeMatch[1].trim();
      // Remove markdown code fences
      code = code.replace(/^```html?\s*\n?/, '').replace(/\n?```\s*$/, '');
      // Trim anything after closing </html> tag (trailing explanation)
      const htmlEndIdx = code.search(/<\/html>/i);
      if (htmlEndIdx > -1) {
        code = code.substring(0, htmlEndIdx + '</html>'.length);
      }
      return code;
    }

    // Strategy 2: Look for raw HTML in the response
    // Match from <!DOCTYPE html> or <html to </html>
    const htmlFullMatch = text.match(/(<!DOCTYPE html>[\s\S]*?<\/html>)/i);
    if (htmlFullMatch) {
      let code = htmlFullMatch[1].trim();
      code = code.replace(/^```html?\s*\n?/, '').replace(/\n?```\s*$/, '');
      return code;
    }

    // Strategy 3: HTML started but not yet closed (streaming in progress)
    const htmlStartMatch = text.match(/(<!DOCTYPE html>[\s\S]*)/i);
    if (htmlStartMatch) {
      let code = htmlStartMatch[1].trim();
      code = code.replace(/^```html?\s*\n?/, '').replace(/\n?```\s*$/, '');
      return code;
    }

    // Strategy 4: Look inside markdown code fence
    const fenceMatch = text.match(/```html?\s*\n([\s\S]*?)(?:\n```|$)/);
    if (fenceMatch) {
      return fenceMatch[1].trim();
    }

    return '';
  };

  /**
   * Extract description from accumulated streaming text.
   */
  const extractDescriptionFromText = (text: string): string => {
    const codeMatch = text.match(/CODE:\s*([\s\S]*)/);
    if (codeMatch) {
      const descMatch = text.match(/DESCRIPTION:\s*([\s\S]*?)(?=CODE:)/);
      return descMatch ? descMatch[1].trim() : 'Code generated successfully!';
    }
    const htmlMatch = text.match(/(<!DOCTYPE html>[\s\S]*?<\/html>)/i);
    if (htmlMatch) {
      return text.replace(htmlMatch[0], '').trim() || 'Code generated successfully!';
    }
    // Fallback: try to find description before any HTML
    const htmlStartMatch = text.match(/(<!DOCTYPE html>[\s\S]*)/i);
    if (htmlStartMatch) {
      return text.replace(htmlStartMatch[0], '').trim() || 'Code generated successfully!';
    }
    return text.trim();
  };

  /**
   * Make a single AI streaming call via the DeepSeek backend proxy.
   * Uses SSE (Server-Sent Events) for real-time streaming.
   * Auth is handled via Bearer token from localStorage (same as SDK's internal mechanism).
   */
  const callAiStream = async (
    chatMessages: Array<{ role: string; content: string }>,
    onChunkUpdate: (fullContent: string) => void
  ): Promise<string> => {
    let fullContent = '';

    // Use relative URL — Vite proxy forwards /api/v1/* to the backend.
    const apiUrl = '/api/v1/deepseek/chat';

    // The SDK stores the JWT in localStorage under key "token".
    // We must include it as a Bearer token for our custom backend endpoint.
    const authToken = localStorage.getItem('token');
    if (!authToken) {
      throw new Error('Not authenticated. Please sign in first.');
    }

    const payload = {
      messages: chatMessages,
      model: config.aiModel,
      temperature: 0.7,
      max_tokens: 8192,
      stream: true,
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
      credentials: 'include',
    });

    if (!response.ok) {
      const errorBody = await response.text();
      let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      try {
        const errorJson = JSON.parse(errorBody);
        errorMessage = errorJson.detail || errorMessage;
      } catch {
        if (errorBody) errorMessage += ` - ${errorBody.substring(0, 200)}`;
      }
      throw new Error(errorMessage);
    }

    // Parse SSE stream
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Response body is not readable');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE events (separated by double newlines)
        const events = buffer.split('\n\n');
        buffer = events.pop() || ''; // Keep incomplete event in buffer

        for (const event of events) {
          const lines = event.split('\n');
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6);
              if (dataStr.trim() === '[DONE]') {
                console.log('[useConversation] Stream complete, length:', fullContent.length);
                return fullContent;
              }
              try {
                const parsed = JSON.parse(dataStr);
                if (parsed.error) {
                  throw new Error(parsed.error);
                }
                if (parsed.content) {
                  fullContent += parsed.content;
                  onChunkUpdate(fullContent);
                }
              } catch (e) {
                if (e instanceof SyntaxError) continue;
                throw e;
              }
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    console.log('[useConversation] Stream part complete, length:', fullContent.length);
    return fullContent;
  };

  const sendMessage = async (content: string): Promise<string | null> => {
    const convId = conversationIdRef.current;
    const projId = projectIdRef.current;
    if (!convId || !projId) return null;

    setGenerating(true);
    setError(null);
    setAuthRequired(false);
    setStreamingContent('');
    setStreamingCode('');
    setGenerationPart(0);
    setTotalParts(0);
    let generatedCode: string | null = null;

    // Save user message
    const userMsg = localDb.createMessage(convId, 'user', content) as Message;
    setMessages((prev) => [...prev, userMsg]);

    try {
      const systemPrompt = `You are CodeForge AI, an expert web developer assistant. When the user describes what they want to build, you generate a complete, self-contained HTML file with inline CSS and JavaScript.

Rules:
- Always output a COMPLETE HTML document (<!DOCTYPE html> through </html>)
- Include <meta charset="UTF-8"> and <meta name="viewport" content="width=device-width, initial-scale=1.0"> in <head>
- Include all CSS in a <style> tag in the <head>
- Include all JavaScript in a <script> tag before </body>
- Use modern, clean design with good color schemes
- Make the page responsive
- Add smooth animations and transitions where appropriate
- IMPORTANT: You MUST output the COMPLETE code. Do NOT truncate or abbreviate. Always end with </body></html>.
- VISIBILITY RULES (critical — violating these causes blank/white screens):
  * Body must have visible content — NEVER leave body empty or hidden
  * Always set explicit text color AND background color on body (e.g., body { color: #333; background: #fff; })
  * NEVER use color that matches background (e.g., white text on white bg)
  * NEVER set opacity: 0, visibility: hidden, or display: none on body or main content containers
  * NEVER position content off-screen (e.g., left: -9999px)
  * If using dark backgrounds, use light text colors and vice versa
  * Content must be visible immediately on page load — do not hide content behind animations that never trigger
  * If using JavaScript to show content, include a <noscript> fallback or ensure content is visible in HTML by default
- First, briefly describe what you'll build (1-2 sentences), then provide the complete code
- Do NOT add any text or explanation after the closing </html> tag

Format your response EXACTLY as:
DESCRIPTION: [brief description]
CODE: [complete HTML code starting with <!DOCTYPE html> and ending with </html>]`;

      const chatMessages: Array<{ role: string; content: string }> = [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
        { role: 'user', content },
      ];

      console.log('[useConversation] Calling DeepSeek API (streaming) with model:', config.aiModel);

      // Track accumulated raw content across all continuation calls
      let accumulatedRawContent = '';
      let currentPart = 1;
      setGenerationPart(1);

      // First call
      const firstResult = await callAiStream(chatMessages, (partialContent) => {
        setStreamingContent(partialContent);
        const code = extractCodeFromText(partialContent);
        if (code) {
          setStreamingCode(code);
        }
      });

      accumulatedRawContent = firstResult;

      // Check if the code output was truncated and needs continuation
      let extractedCode = extractCodeFromText(accumulatedRawContent);
      let continuationAttempts = 0;
      const maxContinuations = config.maxContinuations;

      while (extractedCode && isHtmlTruncated(extractedCode) && continuationAttempts < maxContinuations) {
        continuationAttempts++;
        currentPart++;
        setGenerationPart(currentPart);
        setTotalParts(currentPart); // We don't know total ahead of time, show current

        console.log(`[useConversation] Output truncated, requesting continuation ${continuationAttempts}/${maxContinuations}`);

        // Build continuation prompt with context of where we left off
        const lastContext = getLastLines(extractedCode, 8);
        const continuationPrompt = `Your previous output was truncated. Continue EXACTLY from where you left off. Do NOT repeat any content already generated. Do NOT add any explanation or description. Just continue the HTML code directly.

Here are the last few lines you generated (continue from after these):
\`\`\`
${lastContext}
\`\`\`

Continue the code now (no preamble, just the remaining HTML/CSS/JS code):`;

        const continuationMessages: Array<{ role: string; content: string }> = [
          { role: 'system', content: 'You are continuing to output HTML code that was truncated. Output ONLY the remaining code, starting exactly where the previous output ended. Do NOT repeat any already-generated content. Do NOT add explanations or markdown fences. Just raw HTML/CSS/JS code. You MUST eventually close all open tags and end with </body></html>.' },
          { role: 'user', content: continuationPrompt },
        ];

        // Make continuation call
        const continuationResult = await callAiStream(continuationMessages, (partialContent) => {
          // Show combined content during streaming
          const combinedCode = extractedCode + cleanContinuationCode(partialContent, lastContext);
          setStreamingContent(`DESCRIPTION: Generating... (part ${currentPart})\nCODE: ${combinedCode}`);
          setStreamingCode(combinedCode);
        });

        // Clean and append continuation
        const cleanedContinuation = cleanContinuationCode(continuationResult, lastContext);
        extractedCode = extractedCode + cleanedContinuation;

        // Update the accumulated raw content with the combined code
        accumulatedRawContent = `DESCRIPTION: ${extractDescriptionFromText(accumulatedRawContent)}\nCODE: ${extractedCode}`;

        // Update streaming display
        setStreamingContent(accumulatedRawContent);
        setStreamingCode(extractedCode);
      }

      if (continuationAttempts > 0) {
        console.log(`[useConversation] Generation completed after ${currentPart} parts`);
      }

      // Final content processing
      const finalContent = accumulatedRawContent;

      if (!finalContent) {
        console.error('[useConversation] Empty content after streaming');
        setError('AI returned an empty response. Please try again.');
        setGenerating(false);
        setStreamingContent('');
        setStreamingCode('');
        setGenerationPart(0);
        setTotalParts(0);
        return null;
      }

      // Parse the final response
      const assistantContent = extractDescriptionFromText(finalContent);
      const codeFromResponse = extractCodeFromText(finalContent);

      // Save assistant message (include part info if multi-part)
      const partInfo = continuationAttempts > 0 ? ` (generated in ${currentPart} parts)` : '';
      const assistantMsg = localDb.createMessage(convId, 'assistant', assistantContent + partInfo) as Message;
      setMessages((prev) => [...prev, assistantMsg]);

      // Save version if code was generated
      if (codeFromResponse) {
        generatedCode = codeFromResponse;
        const nextVersion = versionsRef.current.length > 0 ? versionsRef.current[0].version_number + 1 : 1;
        const newVersion = localDb.createVersion(projId, codeFromResponse, nextVersion, content) as Version;
        setVersions((prev) => [newVersion, ...prev]);
        setLastGeneratedCode(codeFromResponse);
      } else {
        setError('AI responded but no code was generated. Try rephrasing your request.');
      }
    } catch (err) {
      console.error('[useConversation] Error in sendMessage:', err);
      const errorText = err instanceof Error ? err.message : String(err);

      const axiosResponse = (err as { response?: { status?: number; statusText?: string; data?: unknown } })?.response;
      const httpStatus = axiosResponse?.status || 0;
      const httpStatusText = axiosResponse?.statusText || '';
      const responseBody = axiosResponse?.data ? JSON.stringify(axiosResponse.data).substring(0, 200) : '';

      // 401 — auth token missing/invalid/expired
      if (httpStatus === 401 || errorText.includes('401') || errorText.includes('Authentication error')) {
        setAuthRequired(true);
        setError(`Authentication required. Please sign in again. ${responseBody}`);
        const assistantMsg = localDb.createMessage(
          conversationIdRef.current!,
          'assistant',
          '⚠️ Authentication required. Please sign in again to use the AI service. Your session may have expired.'
        ) as Message;
        setMessages((prev) => [...prev, assistantMsg]);
      } else if (httpStatus === 405) {
        setError(`Method Not Allowed (405) — the AI endpoint rejected the request. ${responseBody}`);
      } else if (httpStatus === 429) {
        setError(`Too many requests (429). Please wait a moment and try again. ${responseBody}`);
      } else if (httpStatus >= 500) {
        setError(`Server error (${httpStatus}). The AI service may be temporarily unavailable. ${responseBody}`);
      } else if (errorText.includes('Failed to fetch') || errorText.includes('NetworkError') || errorText.includes('fetch')) {
        setError('Network error: Cannot reach the AI service. Please check your connection and try again.');
      } else if (errorText.includes('timeout') || errorText.includes('Timeout') || errorText.includes('abort')) {
        setError('AI request timed out. Please try again.');
      } else if (httpStatus > 0) {
        setError(`HTTP ${httpStatus}: ${httpStatusText}. ${responseBody}`);
      } else {
        setError(`Error: ${errorText.substring(0, 200)}`);
      }

      // Save partial content if we got some streaming data
      const currentStreamingCode = extractCodeFromText(streamingContent);
      if (currentStreamingCode) {
        // We have partial code — save it as a version so user doesn't lose progress
        const partialMsg = localDb.createMessage(
          conversationIdRef.current!,
          'assistant',
          'Code generation was interrupted but partial code was saved.'
        ) as Message;
        setMessages((prev) => [...prev, partialMsg]);

        // Save partial version
        const nextVersion = versionsRef.current.length > 0 ? versionsRef.current[0].version_number + 1 : 1;
        const partialVersion = localDb.createVersion(projId!, currentStreamingCode, nextVersion, content + ' (partial)') as Version;
        setVersions((prev) => [partialVersion, ...prev]);
        setLastGeneratedCode(currentStreamingCode);
        generatedCode = currentStreamingCode;
      } else if (streamingContent) {
        const partialMsg = localDb.createMessage(
          conversationIdRef.current!,
          'assistant',
          streamingContent + '\n\n⚠️ Generation was interrupted.'
        ) as Message;
        setMessages((prev) => [...prev, partialMsg]);
      } else {
        try {
          const localMsg = localDb.createMessage(
            conversationIdRef.current!,
            'assistant',
            `Sorry, there was an error: ${errorText.substring(0, 100)}`
          );
          setMessages((prev) => [...prev, localMsg as Message]);
        } catch (e) {
          console.error('Error saving error message:', e);
        }
      }
    }

    setGenerating(false);
    setStreamingContent('');
    setStreamingCode('');
    setGenerationPart(0);
    setTotalParts(0);
    return generatedCode;
  };

  const rollbackToVersion = async (versionId: number) => {
    const version = versions.find((v) => v.id === versionId);
    if (!version) return null;
    setLastGeneratedCode(version.code_content);
    return version.code_content;
  };

  return {
    messages,
    versions,
    loading,
    generating,
    error,
    lastGeneratedCode,
    isDemoMode: false,
    authRequired,
    streamingContent,
    streamingCode,
    generationPart,
    totalParts,
    sendMessage,
    rollbackToVersion,
    refreshConversation: initConversation,
  };
}

/**
 * Clean continuation code by removing any repeated context from the beginning.
 * The AI might repeat the last few lines we sent as context.
 */
function cleanContinuationCode(continuation: string, lastContext: string): string {
  let cleaned = continuation.trim();

  // Remove markdown code fences if present (various formats)
  cleaned = cleaned.replace(/^```(?:html|css|javascript|js)?\s*\n?/, '').replace(/\n?```\s*$/, '');

  // Remove any leading "Here's the continuation:" type preamble
  cleaned = cleaned.replace(/^(?:Here(?:'s| is) the (?:continuation|remaining|rest).*?:\s*\n?)/i, '');

  // If the continuation starts with content from our context, remove the overlap
  const contextLines = lastContext.trim().split('\n');

  // Try to find overlap — check if continuation starts with any suffix of the context
  for (let i = 0; i < contextLines.length; i++) {
    const contextSuffix = contextLines.slice(i).join('\n').trim();
    if (contextSuffix && cleaned.startsWith(contextSuffix)) {
      cleaned = cleaned.slice(contextSuffix.length);
      break;
    }
  }

  // Line-by-line overlap detection from the start
  if (cleaned) {
    const cleanedLines = cleaned.split('\n');
    let overlapEnd = 0;

    for (let i = 0; i < Math.min(cleanedLines.length, contextLines.length); i++) {
      const cleanedLine = cleanedLines[i].trim();
      const contextLine = contextLines[i]?.trim();
      if (cleanedLine && contextLine && cleanedLine === contextLine) {
        overlapEnd = i + 1;
      } else {
        break;
      }
    }

    if (overlapEnd > 0) {
      cleaned = cleanedLines.slice(overlapEnd).join('\n');
    }
  }

  // Remove any trailing content after </html> that the AI might add
  const htmlEndIdx = cleaned.search(/<\/html>/i);
  if (htmlEndIdx > -1) {
    cleaned = cleaned.substring(0, htmlEndIdx + '</html>'.length);
  }

  return cleaned;
}