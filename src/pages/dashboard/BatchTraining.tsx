import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { localDB } from '@/lib/localDB';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Play,
  Box,
  Layers,
  Settings2,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Model {
  id: string;
  name: string;
  model_type: string;
  status: string;
  accuracy: number | null;
}

interface BatchJob {
  modelId: string;
  modelName: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  jobId?: string;
}

export default function BatchTrainingPage() {
  const { user } = useAuth();
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [batchJobs, setBatchJobs] = useState<BatchJob[]>([]);
  const [isTraining, setIsTraining] = useState(false);

  // Shared configuration
  const [epochs, setEpochs] = useState(10);
  const [learningRate, setLearningRate] = useState(0.001);
  const [batchSize, setBatchSize] = useState(32);

  useEffect(() => {
    if (user) fetchModels();
  }, [user]);

  const fetchModels = async () => {
    const { data } = await localDB
      .from('models')
      .select('*')
      .eq('user_id', user?.uid)
      .order('created_at', { ascending: false });

    // Client-side filter not strictly needed if we query by user_id in localDB, but safe to keep logic if we reused arrays
    const userModels = (data || []);
    setModels(userModels as Model[]);
    setLoading(false);
  };

  const toggleModel = (modelId: string) => {
    setSelectedModels(prev =>
      prev.includes(modelId)
        ? prev.filter(id => id !== modelId)
        : [...prev, modelId]
    );
  };

  const selectAll = () => {
    if (selectedModels.length === models.length) {
      setSelectedModels([]);
    } else {
      setSelectedModels(models.map(m => m.id));
    }
  };

  const startBatchTraining = async () => {
    if (!user || selectedModels.length === 0) return;

    setIsTraining(true);

    // Initialize batch jobs
    const initialJobs: BatchJob[] = selectedModels.map(id => ({
      modelId: id,
      modelName: models.find(m => m.id === id)?.name || 'Unknown',
      status: 'pending',
      progress: 0
    }));
    setBatchJobs(initialJobs);

    // Start training for each model
    for (let i = 0; i < selectedModels.length; i++) {
      const modelId = selectedModels[i];

      // Update status to running
      setBatchJobs(prev => prev.map(job =>
        job.modelId === modelId ? { ...job, status: 'running' } : job
      ));

      try {
        // Create training job (LocalDB)
        const { data: jobData } = await localDB
          .from('training_jobs')
          .insert({
            model_id: modelId,
            user_id: user.uid,
            status: 'queued',
            epochs: epochs,
            progress: 0,
            current_epoch: 0,
            started_at: new Date().toISOString()
          })
          .select()
          .single();

        // Update model status
        await localDB
          .from('models')
          .update({ status: 'training' })
          .eq('id', modelId);

        // Simulate progress updates
        for (let p = 0; p <= 100; p += 10) {
          await new Promise(resolve => setTimeout(resolve, 200));

          // Update local DB during simulation
          if (p % 20 === 0) { // Optimize updates
            localDB.from('training_jobs').update({ progress: p }).eq('id', jobData.id);
          }

          setBatchJobs(prev => prev.map(job =>
            job.modelId === modelId ? { ...job, progress: p, jobId: jobData.id } : job
          ));
        }

        // Mark as completed
        await localDB.from('training_jobs').update({ status: 'completed', progress: 100 }).eq('id', jobData.id);
        await localDB.from('models').update({ status: 'trained' }).eq('id', modelId);

        setBatchJobs(prev => prev.map(job =>
          job.modelId === modelId ? { ...job, status: 'completed', progress: 100 } : job
        ));

      } catch (error) {
        console.error(`Failed to train model ${modelId}:`, error);
        setBatchJobs(prev => prev.map(job =>
          job.modelId === modelId ? { ...job, status: 'failed' } : job
        ));
      }
    }

    setIsTraining(false);
    toast.success(`Batch training completed for ${selectedModels.length} models`);
  };

  const getStatusIcon = (status: BatchJob['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-5 h-5 text-emerald-400" />;
      case 'running':
        return <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />;
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-destructive" />;
      default:
        return <Clock className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'deployed':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'training':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'ready':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <DashboardLayout
      title="Batch Training"
      description="Train multiple models simultaneously with shared configuration"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Model Selection */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="glass-card">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Layers className="w-5 h-5" />
                  Select Models
                </CardTitle>
                <CardDescription>Choose models to include in batch training</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={selectAll}>
                {selectedModels.length === models.length ? 'Deselect All' : 'Select All'}
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : models.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Box className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No models found</p>
                  <p className="text-sm">Create models first to use batch training</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {models.map((model) => (
                    <div
                      key={model.id}
                      onClick={() => !isTraining && toggleModel(model.id)}
                      className={cn(
                        "flex items-center gap-4 p-4 rounded-lg border cursor-pointer transition-all",
                        selectedModels.includes(model.id)
                          ? "bg-primary/10 border-primary/30"
                          : "bg-muted/20 border-border/50 hover:bg-muted/30",
                        isTraining && "cursor-not-allowed opacity-60"
                      )}
                    >
                      <Checkbox
                        checked={selectedModels.includes(model.id)}
                        disabled={isTraining}
                      />
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                        <Box className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{model.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{model.model_type}</p>
                      </div>
                      <Badge variant="outline" className={cn("text-xs", getStatusColor(model.status))}>
                        {model.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Batch Progress */}
          {batchJobs.length > 0 && (
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="text-lg">Training Progress</CardTitle>
                <CardDescription>
                  {batchJobs.filter(j => j.status === 'completed').length} of {batchJobs.length} completed
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {batchJobs.map((job) => (
                    <div key={job.modelId} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(job.status)}
                          <span className="font-medium text-foreground">{job.modelName}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">{job.progress}%</span>
                      </div>
                      <Progress value={job.progress} className="h-2" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Configuration Panel */}
        <div className="space-y-4">
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings2 className="w-5 h-5" />
                Shared Configuration
              </CardTitle>
              <CardDescription>Settings applied to all selected models</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Epochs</Label>
                <Input
                  type="number"
                  value={epochs}
                  onChange={e => setEpochs(Number(e.target.value))}
                  min={1}
                  max={100}
                  disabled={isTraining}
                />
              </div>
              <div>
                <Label>Learning Rate</Label>
                <Input
                  type="number"
                  value={learningRate}
                  onChange={e => setLearningRate(Number(e.target.value))}
                  step={0.0001}
                  min={0.0001}
                  max={1}
                  disabled={isTraining}
                />
              </div>
              <div>
                <Label>Batch Size</Label>
                <Input
                  type="number"
                  value={batchSize}
                  onChange={e => setBatchSize(Number(e.target.value))}
                  min={1}
                  max={256}
                  disabled={isTraining}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card">
            <CardContent className="pt-6">
              <div className="text-center mb-4">
                <p className="text-3xl font-bold text-foreground">{selectedModels.length}</p>
                <p className="text-sm text-muted-foreground">models selected</p>
              </div>
              <Button
                onClick={startBatchTraining}
                className="w-full bg-gradient-to-r from-primary to-accent"
                disabled={selectedModels.length === 0 || isTraining}
              >
                {isTraining ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Training...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" />
                    Start Batch Training
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
