import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { History, Save, RotateCcw, Loader2, Clock, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { localDB, Model, ModelVersion } from '@/lib/localDB';

interface ModelVersioningProps {
  model: Model;
  onModelUpdate: (model: Model) => void;
}

export function ModelVersioning({ model, onModelUpdate }: ModelVersioningProps) {
  const { user } = useAuth();
  const [versions, setVersions] = useState<ModelVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [versionName, setVersionName] = useState('');
  const [versionDescription, setVersionDescription] = useState('');

  useEffect(() => {
    if (user && model.id) {
      fetchVersions();
    }
  }, [user, model.id]);

  const fetchVersions = async () => {
    const { data } = await localDB
      .from('model_versions')
      .select('*')
      .eq('model_id', model.id)
      .order('version_number', { ascending: false });

    setVersions((data || []) as ModelVersion[]);
    setLoading(false);
  };

  const saveVersion = async () => {
    if (!user) return;

    setSaving(true);
    try {
      const nextVersionNumber = versions.length > 0
        ? Math.max(...versions.map(v => v.version_number)) + 1
        : 1;

      await localDB.from('model_versions').insert({
        model_id: model.id,
        user_id: user.uid,
        version_number: nextVersionNumber,
        name: versionName || `Version ${nextVersionNumber}`,
        description: versionDescription || null,
        parameters: model.parameters,
        accuracy: model.accuracy,
        training_progress: model.training_progress,
        status: model.status,
        created_at: new Date().toISOString(),
        snapshot_data: {
          model_type: model.model_type,
          name: model.name
        }
      });

      toast.success(`Version ${nextVersionNumber} saved!`);
      setSaveDialogOpen(false);
      setVersionName('');
      setVersionDescription('');
      fetchVersions();
    } catch (error) {
      toast.error('Failed to save version');
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const restoreVersion = async (version: ModelVersion) => {
    if (!user) return;

    setRestoring(version.id);
    try {
      await localDB
        .from('models')
        .update({
          parameters: version.parameters,
          accuracy: version.accuracy,
          training_progress: version.training_progress,
          status: version.status
        })
        .eq('id', model.id);

      onModelUpdate({
        ...model,
        parameters: version.parameters,
        accuracy: version.accuracy,
        training_progress: version.training_progress,
        status: version.status as Model['status']
      });

      toast.success(`Restored to Version ${version.version_number}`);
    } catch (error) {
      toast.error('Failed to restore version');
      console.error(error);
    } finally {
      setRestoring(null);
    }
  };

  const deleteVersion = async (version: ModelVersion) => {
    try {
      await localDB
        .from('model_versions')
        .delete()
        .eq('id', version.id);

      toast.success('Version deleted');
      fetchVersions();
    } catch (error) {
      toast.error('Failed to delete version');
      console.error(error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'deployed':
      case 'completed':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'training':
      case 'running':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'ready':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <Card className="glass-card">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="w-5 h-5" />
            Version History
          </CardTitle>
          <CardDescription>Track and restore previous model states</CardDescription>
        </div>
        <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Save className="w-4 h-4 mr-2" />
              Save Version
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Save Current State as Version</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div>
                <Label>Version Name (optional)</Label>
                <Input
                  value={versionName}
                  onChange={e => setVersionName(e.target.value)}
                  placeholder={`Version ${versions.length + 1}`}
                />
              </div>
              <div>
                <Label>Description (optional)</Label>
                <Input
                  value={versionDescription}
                  onChange={e => setVersionDescription(e.target.value)}
                  placeholder="What changed in this version?"
                />
              </div>
              <Button onClick={saveVersion} className="w-full" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Version
                  </>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : versions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No versions saved yet</p>
            <p className="text-sm">Save a version to track model states</p>
          </div>
        ) : (
          <div className="space-y-3">
            {versions.map((version) => (
              <div
                key={version.id}
                className="flex items-center justify-between p-4 rounded-lg bg-muted/20 border border-border/50"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <span className="text-sm font-bold text-primary">v{version.version_number}</span>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">
                      {version.name || `Version ${version.version_number}`}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {new Date(version.created_at).toLocaleString()}
                    </div>
                    {version.description && (
                      <p className="text-xs text-muted-foreground mt-1">{version.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-sm">
                    <p className="text-muted-foreground">Accuracy</p>
                    <p className="font-medium text-foreground">
                      {version.accuracy ? `${version.accuracy}%` : '--'}
                    </p>
                  </div>
                  <Badge variant="outline" className={cn("text-xs", getStatusColor(version.status))}>
                    {version.status}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => restoreVersion(version)}
                    disabled={restoring === version.id}
                  >
                    {restoring === version.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4 mr-1" />
                        Restore
                      </>
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteVersion(version)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
