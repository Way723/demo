import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Code2, Sparkles, Zap, LogIn } from 'lucide-react';

export default function Auth() {
  const { signIn, error } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      {/* Hero Section */}
      <div className="text-center mb-8">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <Code2 className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            CodeForge AI
          </h1>
        </div>
        <p className="text-slate-400 text-lg max-w-md">
          Describe what you want to build. Watch AI generate code in real-time with live preview.
        </p>
      </div>

      {/* Features */}
      <div className="flex gap-6 mb-8 text-sm text-slate-500">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span>AI Code Generation</span>
        </div>
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-purple-400" />
          <span>Live Preview</span>
        </div>
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <span>Version History</span>
        </div>
      </div>

      {/* Auth Card */}
      <Card className="w-full max-w-md bg-slate-900 border-slate-800">
        <CardHeader className="text-center">
          <CardTitle className="text-white">Welcome</CardTitle>
          <CardDescription className="text-slate-400">
            Sign in to start building with AI
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          <Button
            onClick={signIn}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white h-11 text-base gap-2"
          >
            <LogIn className="w-4 h-4" />
            Sign In to Continue
          </Button>
          {error && (
            <p className="text-sm text-red-400 text-center">{error}</p>
          )}
          <p className="text-xs text-slate-500 text-center">
            Secure authentication powered by Atoms Cloud
          </p>
        </CardContent>
      </Card>

      {/* Footer */}
      <p className="mt-6 text-slate-600 text-sm">
        Powered by AI • Built with React & Atoms Cloud
      </p>
    </div>
  );
}