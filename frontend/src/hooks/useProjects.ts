import { useState, useEffect, useCallback } from 'react';
import { client, Project } from '@/lib/client';
import { useAuth } from '@/contexts/AuthContext';
import * as localDb from '@/lib/localDb';

// Backend entities are NOT available (tables don't exist yet).
// Use localStorage for all data operations to avoid 405 errors.
// When Atoms Cloud entities are created, set this to true.
const USE_BACKEND_ENTITIES = false;

// Helper: ensure we always get an array from SDK response
function toArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.rows)) return obj.rows as T[];
    if (obj.id !== undefined) return [obj as T];
  }
  return [];
}

export function useProjects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProjects = useCallback(async () => {
    if (!user) {
      setProjects([]);
      setLoading(false);
      return;
    }
    setLoading(true);

    if (USE_BACKEND_ENTITIES) {
      try {
        const response = await client.entities.projects.query({
          sort: '-updated_at',
        });
        setProjects(toArray<Project>(response.data));
      } catch (error) {
        console.error('Error fetching projects:', error);
        setProjects(localDb.queryProjects() as Project[]);
      }
    } else {
      setProjects(localDb.queryProjects() as Project[]);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const createProject = async (name: string, description: string) => {
    if (USE_BACKEND_ENTITIES) {
      try {
        const response = await client.entities.projects.create({
          data: { name, description },
        });
        const project = response.data as Project;
        setProjects((prev) => [project, ...prev]);
        return project;
      } catch (error) {
        console.error('Error creating project:', error);
      }
    }

    const project = localDb.createProject(name, description) as Project;
    setProjects((prev) => [project, ...prev]);
    return project;
  };

  const deleteProject = async (id: number) => {
    if (USE_BACKEND_ENTITIES) {
      try {
        await client.entities.projects.delete({ id });
        setProjects((prev) => prev.filter((p) => p.id !== id));
        return true;
      } catch (error) {
        console.error('Error deleting project:', error);
      }
    }

    localDb.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    return true;
  };

  return { projects, loading, createProject, deleteProject, refreshProjects: fetchProjects };
}