import { useState } from 'react';
import { Project } from '@/lib/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Trash2, FolderOpen, Sparkles } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface ProjectSidebarProps {
  projects: Project[];
  loading: boolean;
  onSelect: (project: Project) => void;
  onCreate: (name: string, description: string) => Promise<Project | null>;
  onDelete: (id: number) => Promise<boolean>;
}

export function ProjectSidebar({ projects, loading, onSelect, onCreate, onDelete }: ProjectSidebarProps) {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    const project = await onCreate(newName.trim(), newDesc.trim());
    if (project) {
      setNewName('');
      setNewDesc('');
      setDialogOpen(false);
      onSelect(project);
    }
    setCreating(false);
  };

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this project?')) {
      await onDelete(id);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-900/50">
      {/* Header */}
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-300">Projects</h2>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-slate-400 hover:text-white hover:bg-slate-700">
                <Plus className="w-4 h-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-slate-900 border-slate-700">
              <DialogHeader>
                <DialogTitle className="text-white">New Project</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 mt-2">
                <Input
                  placeholder="Project name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
                <Input
                  placeholder="Description (optional)"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-white"
                />
                <Button
                  onClick={handleCreate}
                  disabled={!newName.trim() || creating}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  {creating ? 'Creating...' : 'Create Project'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Quick start hint */}
        <div className="flex items-center gap-2 p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
          <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
          <p className="text-xs text-indigo-300">
            Create a project and describe what you want to build. AI will generate the code for you.
          </p>
        </div>
      </div>

      {/* Project List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-500" />
            </div>
          ) : projects.length === 0 ? (
            <div className="text-center py-8 px-4">
              <FolderOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-sm text-slate-500">No projects yet</p>
              <p className="text-xs text-slate-600 mt-1">Click + to create your first project</p>
            </div>
          ) : (
            projects.map((project) => (
              <div
                key={project.id}
                onClick={() => onSelect(project)}
                className="group flex items-center justify-between p-3 rounded-lg hover:bg-slate-800/70 cursor-pointer transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 truncate">{project.name}</p>
                  {project.description && (
                    <p className="text-xs text-slate-500 truncate mt-0.5">{project.description}</p>
                  )}
                  <p className="text-xs text-slate-600 mt-1">
                    {new Date(project.updated_at || project.created_at).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                  onClick={(e) => handleDelete(e, project.id)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}