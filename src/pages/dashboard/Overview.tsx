import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { StatCard } from '@/components/dashboard/StatCard';
import { ModelCard } from '@/components/dashboard/ModelCard';
import { Button } from '@/components/ui/button';
import { Box, Sparkles, Rocket, Activity, Plus, ArrowRight } from 'lucide-react';
import { localDB, Model } from '@/lib/localDB';
import { useAuth } from '@/hooks/useAuth';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface TrainingJob {
  id: string;
  status: string;
  progress: number | null;
}

interface Deployment {
  id: string;
  status: string;
}

export default function DashboardOverview() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [models, setModels] = useState<Model[]>([]);
  const [trainingJobs, setTrainingJobs] = useState<TrainingJob[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    try {
      // Local DB fetch
      const [modelsData, jobsData, deploymentsData] = await Promise.all([
        localDB.from('models').select('*').eq('user_id', user?.uid).order('created_at', { ascending: false }),
        localDB.from('training_jobs').select('*').eq('user_id', user?.uid).order('created_at', { ascending: false }),
        localDB.from('deployments').select('*').eq('user_id', user?.uid),
      ]);

      // Handle the case where modelsData.data is undefined/null by defaulting to empty array
      // Slice to limit to 4 *after* fetching (since localDB mock .limit isn't fully robust yet in this chain)
      if (modelsData.data) setModels((modelsData.data as Model[]).slice(0, 4));
      if (jobsData.data) setTrainingJobs(jobsData.data as TrainingJob[]);
      if (deploymentsData.data) setDeployments(deploymentsData.data as Deployment[]);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTrain = async (modelId: string) => {
    try {
      // Create a training job
      await localDB.from('training_jobs').insert({
        model_id: modelId,
        user_id: user?.uid,
        status: 'running',
        epochs: 100,
        current_epoch: 0,
        progress: 0,
        started_at: new Date().toISOString()
      });

      // Update model status
      await localDB.from('models').update({ status: 'training' }).eq('id', modelId);

      toast.success('Training started!');
      navigate('/dashboard/training');
    } catch (error) {
      toast.error('Failed to start training');
    }
  };

  const deleteModel = async (id: string) => {
    await localDB.from('models').delete().eq('id', id);
    toast.success('Model deleted');
    fetchData();
  };

  const activeTraining = trainingJobs.filter(j => j.status === 'running').length;
  const activeDeployments = deployments.filter(d => d.status === 'active').length;

  return (
    <DashboardLayout
      title="Dashboard"
      description="Welcome back! Here's an overview of your AI models and training."
      actions={
        <Link to="/dashboard/models">
          <Button className="bg-gradient-to-r from-primary to-neon-purple hover:opacity-90">
            <Plus className="w-4 h-4 mr-2" />
            New Model
          </Button>
        </Link>
      }
    >
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Total Models"
          value={models.length}
          change={{ value: 12, label: 'vs last month' }}
          icon={<Box className="w-5 h-5" />}
        />
        <StatCard
          title="Active Training"
          value={activeTraining}
          change={{ value: 0, label: 'currently running' }}
          icon={<Sparkles className="w-5 h-5" />}
        />
        <StatCard
          title="Deployments"
          value={activeDeployments}
          change={{ value: 8, label: 'vs last month' }}
          icon={<Rocket className="w-5 h-5" />}
        />
        <StatCard
          title="API Requests"
          value="2.4K"
          change={{ value: 23, label: 'vs last week' }}
          icon={<Activity className="w-5 h-5" />}
        />
      </div>

      {/* Recent Models */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-foreground">Recent Models</h2>
          <Link
            to="/dashboard/models"
            className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
          >
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="glass-card rounded-xl p-5 animate-pulse">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-muted" />
                  <div className="space-y-2">
                    <div className="h-4 w-24 bg-muted rounded" />
                    <div className="h-3 w-16 bg-muted rounded" />
                  </div>
                </div>
                <div className="h-6 w-16 bg-muted rounded" />
              </div>
            ))}
          </div>
        ) : models.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {models.map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                onTrain={() => handleTrain(model.id)}
                onDelete={() => deleteModel(model.id)}
              />
            ))}
          </div>
        ) : (
          <div className="glass-card rounded-xl p-12 text-center">
            <Box className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-display text-lg font-semibold text-foreground mb-2">No models yet</h3>
            <p className="text-muted-foreground mb-4">Create your first AI model to get started</p>
            <Link to="/dashboard/models">
              <Button className="bg-gradient-to-r from-primary to-neon-purple hover:opacity-90">
                <Plus className="w-4 h-4 mr-2" />
                Create Model
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="font-display text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link to="/dashboard/training" className="glass-card rounded-xl p-6 hover:border-primary/30 transition-all duration-300 group">
            <Sparkles className="w-8 h-8 text-primary mb-3" />
            <h3 className="font-medium text-foreground mb-1 group-hover:text-primary transition-colors">Start Training</h3>
            <p className="text-sm text-muted-foreground">Train a new model from scratch or resume existing training</p>
          </Link>
          <Link to="/dashboard/fine-tuning" className="glass-card rounded-xl p-6 hover:border-accent/30 transition-all duration-300 group">
            <svg className="w-8 h-8 text-accent mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <h3 className="font-medium text-foreground mb-1 group-hover:text-accent transition-colors">Fine-tune Model</h3>
            <p className="text-sm text-muted-foreground">Optimize your model with custom datasets and parameters</p>
          </Link>
          <Link to="/dashboard/deployments" className="glass-card rounded-xl p-6 hover:border-emerald-500/30 transition-all duration-300 group">
            <Rocket className="w-8 h-8 text-emerald-400 mb-3" />
            <h3 className="font-medium text-foreground mb-1 group-hover:text-emerald-400 transition-colors">Deploy Model</h3>
            <p className="text-sm text-muted-foreground">Deploy your trained model as a scalable API endpoint</p>
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
