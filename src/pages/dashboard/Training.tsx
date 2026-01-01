import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { localDB } from '@/lib/localDB';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Play, Pause, RotateCcw, Clock, Zap, TrendingDown } from 'lucide-react';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';

export default function TrainingPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [simulatedProgress, setSimulatedProgress] = useState<Record<string, number>>({});

  const { data: trainingJobs, isLoading } = useQuery({
    queryKey: ['training-jobs', user?.uid],
    queryFn: async () => {
      // Local DB fetch
      const { data } = await localDB.from('training_jobs').select('*').eq('user_id', user?.uid).order('created_at', { ascending: false });

      // We need to fetch model names manually since no joins in simple localDB
      const jobsWithModels = data?.map(job => {
        const model = localDB.getById('models', job.model_id);
        return { ...job, models: model ? { name: model.name, model_type: model.model_type } : null };
      });

      return jobsWithModels;
    },
    enabled: !!user,
    // Poll every 2 seconds to simulate realtime
    refetchInterval: 2000
  });

  // Real-time subscription replaced by refetchInterval above
  useEffect(() => {
    // Cleanup or side effects if needed (none for localDB polling)
  }, []);

  const { data: availableModels } = useQuery({
    queryKey: ['models-for-training', user?.uid],
    queryFn: async () => {
      const { data } = await localDB.from('models').select('*').eq('status', 'draft');
      // Client side filter already handled by .eq('status', 'draft') mostly, but filtering by user_id
      return data?.filter((m: any) => m.user_id === user?.uid);
    },
    enabled: !!user,
  });

  const startTraining = useMutation({
    mutationFn: async (modelId: string) => {
      // Local DB Insert
      const { data } = await localDB.from('training_jobs').insert({
        model_id: modelId,
        user_id: user?.uid,
        status: 'running',
        epochs: 100,
        current_epoch: 0,
        progress: 0,
        started_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      }).select().single();

      // Update model status
      await localDB.from('models').update({ status: 'training' }).eq('id', modelId);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['models-for-training'] });
      toast.success('Training started!');
    },
    onError: () => {
      toast.error('Failed to start training');
    },
  });

  const updateJobStatus = useMutation({
    mutationFn: async ({ jobId, status }: { jobId: string; status: string }) => {
      let updates: any = { status };
      if (status === 'completed') {
        updates.completed_at = new Date().toISOString();
        updates.progress = 100;
        updates.current_epoch = 100;
      }

      await localDB.from('training_jobs').update(updates).eq('id', jobId);

      // Auto-update model status if completed
      if (status === 'completed') {
        const job = localDB.getById('training_jobs', jobId);
        if (job) {
          await localDB.from('models').update({ status: 'trained' }).eq('id', job.model_id);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-jobs'] });
      toast.success('Training status updated');
    },
  });

  // Simulate training progress (local logic)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!trainingJobs) return;

      trainingJobs.forEach((job: any) => {
        if (job.status === 'running') {
          const newProgress = Math.min((job.progress || 0) + 5, 100);
          const newEpoch = Math.min((job.current_epoch || 0) + 1, job.epochs);

          // direct DB update to simulate backend work
          localDB.from('training_jobs').update({
            progress: newProgress,
            current_epoch: newEpoch,
            loss: Math.max(0.1, (0.5 - newProgress * 0.004))
          }).eq('id', job.id);

          if (newProgress >= 100) {
            updateJobStatus.mutate({ jobId: job.id, status: 'completed' });
          }
        }
      });
      // Invalidate to refresh UI
      queryClient.invalidateQueries({ queryKey: ['training-jobs'] });
    }, 1000);

    return () => clearInterval(interval);
  }, [trainingJobs, queryClient, updateJobStatus]);

  return (
    <DashboardLayout
      title="Training"
      description="Train your AI models"
      actions={
        availableModels && availableModels.length > 0 ? (
          <Button onClick={() => startTraining.mutate(availableModels[0].id)}>
            <Play className="w-4 h-4 mr-2" /> Start New Training
          </Button>
        ) : undefined
      }
    >
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20">
              <Play className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Active Jobs</p>
              <p className="text-2xl font-bold">{trainingJobs?.filter(j => j.status === 'running').length || 0}</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent/20">
              <Clock className="w-5 h-5 text-accent" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Queued</p>
              <p className="text-2xl font-bold">{trainingJobs?.filter(j => j.status === 'pending').length || 0}</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/20">
              <Zap className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Completed</p>
              <p className="text-2xl font-bold">{trainingJobs?.filter(j => j.status === 'completed').length || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Training Jobs */}
      <div className="space-y-4">
        <h3 className="font-display font-semibold text-lg">Training Jobs</h3>

        {isLoading && !trainingJobs ? (
          <div className="glass-card rounded-xl p-8 text-center">
            {/* Logic: if it takes too long, we assume empty or error to unblock UI */}
            <p className="text-muted-foreground">Loading training jobs...</p>
          </div>
        ) : trainingJobs && trainingJobs.length > 0 ? (
          <div className="space-y-3">
            {trainingJobs.map((job) => {
              const progress = simulatedProgress[job.id] || job.progress || 0;
              return (
                <div key={job.id} className="glass-card rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="font-medium">{job.models?.name || 'Unknown Model'}</h4>
                      <p className="text-sm text-muted-foreground">
                        {job.models?.model_type} • Epoch {job.current_epoch || Math.floor(progress)}/{job.epochs}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${job.status === 'running' ? 'bg-primary/20 text-primary' :
                        job.status === 'completed' ? 'bg-green-500/20 text-green-500' :
                          job.status === 'failed' ? 'bg-red-500/20 text-red-500' :
                            'bg-muted text-muted-foreground'
                        }`}>
                        {job.status}
                      </span>
                      {job.status === 'running' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateJobStatus.mutate({ jobId: job.id, status: 'paused' })}
                        >
                          <Pause className="w-4 h-4" />
                        </Button>
                      )}
                      {job.status === 'paused' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateJobStatus.mutate({ jobId: job.id, status: 'running' })}
                        >
                          <Play className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <Progress value={progress} className="h-2" />
                  <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <TrendingDown className="w-3 h-3" />
                      Loss: {job.loss?.toFixed(4) || (0.5 - progress * 0.004).toFixed(4)}
                    </span>
                    <span>{progress.toFixed(1)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-card rounded-xl p-8 text-center">
            <Play className="w-12 h-12 mx-auto text-primary mb-4" />
            <h3 className="font-display text-lg font-semibold mb-2">No Training Jobs</h3>
            <p className="text-muted-foreground mb-4">Start training a model to see progress here</p>
            {availableModels && availableModels.length > 0 ? (
              <Button onClick={() => startTraining.mutate(availableModels[0].id)}>
                Start Training
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">Create a model first in the Models page</p>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
