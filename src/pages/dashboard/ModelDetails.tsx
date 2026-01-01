import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useRealtimeTraining } from '@/hooks/useRealtimeTraining';
import { localDB, Model } from '@/lib/localDB';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  Box,
  Play,
  Clock,
  Target,
  TrendingUp,
  Calendar,
  Zap,
  Activity,
  CheckCircle2,
  XCircle,
  Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ModelExport } from '@/components/dashboard/ModelExport';
import { ModelClone } from '@/components/dashboard/ModelClone';
import { ModelVersioning } from '@/components/dashboard/ModelVersioning';
import type { Json } from '@/integrations/supabase/types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';


export default function ModelDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [model, setModel] = useState<Model | null>(null);
  const [loading, setLoading] = useState(true);
  const { trainingJobs, loading: jobsLoading, activeJob } = useRealtimeTraining(id);

  useEffect(() => {
    if (!user || !id) return;

    const fetchModel = async () => {
      const { data } = await localDB
        .from('models')
        .select('*')
        .eq('id', id)
        .single();

      // Ownership check
      if (data && data.user_id && data.user_id !== user.uid) {
        toast.error('You do not have permission to view this model');
        navigate('/dashboard/models');
        return;
      }

      if (!data) {
        toast.error('Model not found');
        navigate('/dashboard/models');
        return;
      }

      setModel(data as Model);
      setLoading(false);
    };

    fetchModel();

    // Polling for updates instead of realtime
    const interval = setInterval(() => {
      fetchModel();
    }, 2000);

    return () => clearInterval(interval);
  }, [user, id, navigate]);

  const startTraining = async () => {
    if (!user || !model) return;

    await localDB.from('training_jobs').insert({
      model_id: model.id,
      user_id: user.uid,
      status: 'running',
      epochs: 10,
      progress: 0,
      current_epoch: 0,
      started_at: new Date().toISOString()
    });

    await localDB
      .from('models')
      .update({ status: 'training' })
      .eq('id', model.id);

    // Update local state immediately for better UX
    setModel(prev => prev ? ({ ...prev, status: 'training' }) : null);

    toast.success('Training job started!');
  };

  // Simulation logic for when the user is on the details page
  useEffect(() => {
    const interval = setInterval(() => {
      if (!activeJob || activeJob.status !== 'running') return;

      const newProgress = Math.min((activeJob.progress || 0) + 2, 100);
      const newEpoch = Math.min((activeJob.current_epoch || 0) + (newProgress % 10 === 0 ? 1 : 0), activeJob.epochs || 10);

      localDB.from('training_jobs').update({
        progress: newProgress,
        current_epoch: newEpoch,
        loss: Math.max(0.1, (0.5 - newProgress * 0.004))
      }).eq('id', activeJob.id);

      if (newProgress >= 100) {
        localDB.from('training_jobs').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', activeJob.id);
        localDB.from('models').update({ status: 'trained' }).eq('id', activeJob.model_id);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeJob]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'deployed':
      case 'completed':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'training':
      case 'running':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'ready':
      case 'queued':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'failed':
        return 'bg-destructive/10 text-destructive border-destructive/20';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-4 h-4" />;
      case 'running':
        return <Loader2 className="w-4 h-4 animate-spin" />;
      case 'failed':
        return <XCircle className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  // Generate mock performance data based on training history
  const generatePerformanceData = () => {
    return trainingJobs
      .filter(job => job.status === 'completed')
      .slice(0, 10)
      .reverse()
      .map((job, index) => ({
        epoch: index + 1,
        loss: job.loss || Math.random() * 0.5 + 0.1,
        accuracy: (1 - (job.loss || Math.random() * 0.3)) * 100
      }));
  };

  if (loading) {
    return (
      <DashboardLayout title="Model Details" description="Loading...">
        <div className="space-y-6">
          <Skeleton className="h-32 w-full" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!model) return null;

  const performanceData = generatePerformanceData();

  return (
    <DashboardLayout
      title={model.name}
      description={model.description || 'AI Model'}
      actions={
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => navigate('/dashboard/models')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Models
          </Button>
          <ModelClone model={model} />
          <ModelExport model={model} />
          {model.status !== 'training' && (
            <Button onClick={startTraining} className="bg-gradient-to-r from-primary to-accent">
              <Play className="w-4 h-4 mr-2" />
              Start Training
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Model Overview */}
        <Card className="glass-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                <Box className="w-7 h-7 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl">{model.name}</CardTitle>
                <CardDescription className="capitalize">{model.model_type} Model</CardDescription>
              </div>
            </div>
            <Badge variant="outline" className={cn("text-sm px-3 py-1", getStatusColor(model.status))}>
              {model.status}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Target className="w-4 h-4" />
                  <span className="text-xs">Accuracy</span>
                </div>
                <p className="text-2xl font-bold text-foreground">
                  {model.accuracy ? `${model.accuracy}%` : '--'}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <TrendingUp className="w-4 h-4" />
                  <span className="text-xs">Training Runs</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{trainingJobs.length}</p>
              </div>
              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Calendar className="w-4 h-4" />
                  <span className="text-xs">Created</span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {new Date(model.created_at).toLocaleDateString()}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Zap className="w-4 h-4" />
                  <span className="text-xs">Last Updated</span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {new Date(model.updated_at).toLocaleDateString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Active Training Progress */}
        {activeJob && (
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary animate-pulse" />
                  <CardTitle className="text-lg">Live Training Progress</CardTitle>
                </div>
                <Badge variant="outline" className={getStatusColor(activeJob.status)}>
                  {activeJob.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">
                    Epoch {activeJob.current_epoch || 0} of {activeJob.epochs || 10}
                  </span>
                  <span className="text-primary font-medium">{activeJob.progress || 0}%</span>
                </div>
                <Progress value={activeJob.progress || 0} className="h-3" />
              </div>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-3 rounded-lg bg-muted/20">
                  <p className="text-xs text-muted-foreground">Current Loss</p>
                  <p className="text-lg font-semibold text-foreground">
                    {activeJob.loss?.toFixed(4) || '--'}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-muted/20">
                  <p className="text-xs text-muted-foreground">Started</p>
                  <p className="text-sm font-medium text-foreground">
                    {activeJob.started_at
                      ? new Date(activeJob.started_at).toLocaleTimeString()
                      : 'Queued'}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-muted/20">
                  <p className="text-xs text-muted-foreground">Epochs Done</p>
                  <p className="text-lg font-semibold text-foreground">
                    {activeJob.current_epoch || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Performance Charts */}
        {performanceData.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="text-lg">Loss Over Time</CardTitle>
                <CardDescription>Training loss across epochs</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={performanceData}>
                      <defs>
                        <linearGradient id="lossGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="epoch" stroke="hsl(var(--muted-foreground))" />
                      <YAxis stroke="hsl(var(--muted-foreground))" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="loss"
                        stroke="hsl(var(--primary))"
                        fill="url(#lossGradient)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="text-lg">Accuracy Trend</CardTitle>
                <CardDescription>Model accuracy over training runs</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={performanceData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="epoch" stroke="hsl(var(--muted-foreground))" />
                      <YAxis stroke="hsl(var(--muted-foreground))" domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="accuracy"
                        stroke="hsl(var(--accent))"
                        strokeWidth={2}
                        dot={{ fill: 'hsl(var(--accent))' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Training History */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-lg">Training History</CardTitle>
            <CardDescription>All training runs for this model</CardDescription>
          </CardHeader>
          <CardContent>
            {jobsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : trainingJobs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No training history yet</p>
                <p className="text-sm">Start a training run to see history here</p>
              </div>
            ) : (
              <div className="space-y-3">
                {trainingJobs.map((job) => (
                  <div
                    key={job.id}
                    className={cn(
                      "flex items-center justify-between p-4 rounded-lg border transition-all",
                      job.status === 'running'
                        ? "bg-primary/5 border-primary/30"
                        : "bg-muted/20 border-border/50"
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center",
                        getStatusColor(job.status)
                      )}>
                        {getStatusIcon(job.status)}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          Training Run #{trainingJobs.length - trainingJobs.indexOf(job)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(job.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Epochs</p>
                        <p className="font-medium text-foreground">
                          {job.current_epoch || 0}/{job.epochs || 10}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Loss</p>
                        <p className="font-medium text-foreground">
                          {job.loss?.toFixed(4) || '--'}
                        </p>
                      </div>
                      <Badge variant="outline" className={cn("ml-2", getStatusColor(job.status))}>
                        {job.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Model Versioning */}
        <ModelVersioning model={model} onModelUpdate={(updated) => setModel(prev => prev ? { ...prev, ...updated } : prev)} />
      </div>
    </DashboardLayout>
  );
}
