import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { localDB } from '@/lib/localDB';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import {
  Rocket,
  Globe,
  Activity,
  Clock,
  Copy,
  Trash2,
  Plus,
  CheckCircle,
  XCircle,
  Loader2
} from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useState } from 'react';

export default function DeploymentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isDeployDialogOpen, setIsDeployDialogOpen] = useState(false);

  const { data: deployments, isLoading } = useQuery({
    queryKey: ['deployments', user?.uid],
    queryFn: async () => {
      const { data } = await localDB.from('deployments').select('*').eq('user_id', user?.uid).order('created_at', { ascending: false });

      // Manual join for models
      const withModels = data?.map(d => {
        const m = localDB.getById('models', d.model_id);
        return {
          ...d,
          models: m ? { name: m.name, model_type: m.model_type, accuracy: m.accuracy } : null
        };
      });
      return withModels;
    },
    enabled: !!user,
  });

  const { data: trainedModels } = useQuery({
    queryKey: ['models-for-deploy', user?.uid],
    queryFn: async () => {
      // Local DB fetch
      const { data } = await localDB.from('models').select('*').eq('status', 'trained');
      return data?.filter((m: any) => m.user_id === user?.uid);
    },
    enabled: !!user,
  });

  const deployModel = useMutation({
    mutationFn: async (modelId: string) => {
      const model = trainedModels?.find(m => m.id === modelId);

      // Local DB insert
      const { data } = await localDB.from('deployments').insert({
        model_id: modelId,
        user_id: user?.uid,
        name: `${model?.name || 'Model'} API`,
        status: 'active',
        endpoint_url: `https://api.molmo-ai.com/v1/models/${modelId.slice(0, 8)}`,
        requests_count: 0,
        avg_latency: Math.floor(Math.random() * 50) + 20,
        created_at: new Date().toISOString()
      }).select().single();

      await localDB.from('models').update({ status: 'deployed' }).eq('id', modelId);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      queryClient.invalidateQueries({ queryKey: ['models-for-deploy'] });
      toast.success('Model deployed successfully!');
      setIsDeployDialogOpen(false);
    },
    onError: () => {
      toast.error('Failed to deploy model');
    },
  });

  const deleteDeployment = useMutation({
    mutationFn: async (deploymentId: string) => {
      const deployment = localDB.getById('deployments', deploymentId);

      await localDB.from('deployments').delete().eq('id', deploymentId);

      if (deployment?.model_id) {
        await localDB.from('models').update({ status: 'trained' }).eq('id', deployment.model_id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      queryClient.invalidateQueries({ queryKey: ['models-for-deploy'] });
      toast.success('Deployment removed');
    },
  });

  const copyEndpoint = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('Endpoint copied to clipboard');
  };

  const totalRequests = deployments?.reduce((acc, d) => acc + (d.requests_count || 0), 0) || 0;
  const avgLatency = deployments?.length
    ? (deployments.reduce((acc, d) => acc + (d.avg_latency || 0), 0) / deployments.length).toFixed(0)
    : 0;

  return (
    <DashboardLayout
      title="Deployments"
      description="Deploy and manage your model APIs"
      actions={
        <Dialog open={isDeployDialogOpen} onOpenChange={setIsDeployDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" /> Deploy Model
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Deploy a Model</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 mt-4">
              {trainedModels && trainedModels.length > 0 ? (
                trainedModels.map((model) => (
                  <button
                    key={model.id}
                    onClick={() => deployModel.mutate(model.id)}
                    className="w-full p-4 rounded-lg border border-border hover:border-primary/50 text-left transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{model.name}</h4>
                        <p className="text-sm text-muted-foreground">{model.model_type}</p>
                      </div>
                      <Rocket className="w-5 h-5 text-primary" />
                    </div>
                  </button>
                ))
              ) : (
                <p className="text-center text-muted-foreground py-4">
                  No trained models available to deploy
                </p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      }
    >
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/20">
              <Globe className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Active</p>
              <p className="text-2xl font-bold">{deployments?.filter(d => d.status === 'active').length || 0}</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20">
              <Activity className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Requests</p>
              <p className="text-2xl font-bold">{totalRequests.toLocaleString()}</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent/20">
              <Clock className="w-5 h-5 text-accent" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Avg Latency</p>
              <p className="text-2xl font-bold">{avgLatency}ms</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/20">
              <Rocket className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Deployments</p>
              <p className="text-2xl font-bold">{deployments?.length || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Deployments List */}
      <div className="space-y-4">
        <h3 className="font-display font-semibold text-lg">Active Endpoints</h3>

        {isLoading ? (
          <div className="glass-card rounded-xl p-8 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-primary" />
          </div>
        ) : deployments && deployments.length > 0 ? (
          <div className="space-y-3">
            {deployments.map((deployment) => (
              <div key={deployment.id} className="glass-card rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-lg ${deployment.status === 'active' ? 'bg-green-500/20' : 'bg-yellow-500/20'
                      }`}>
                      {deployment.status === 'active' ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <XCircle className="w-5 h-5 text-yellow-500" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-medium">{deployment.name}</h4>
                      <p className="text-sm text-muted-foreground">
                        {deployment.models?.name} • {deployment.models?.model_type}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right hidden md:block">
                      <p className="text-sm font-medium">{(deployment.requests_count || 0).toLocaleString()} requests</p>
                      <p className="text-xs text-muted-foreground">{deployment.avg_latency}ms latency</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => copyEndpoint(deployment.endpoint_url || '')}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => deleteDeployment.mutate(deployment.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
                <div className="mt-3 p-2 rounded bg-muted/50 font-mono text-sm overflow-x-auto">
                  {deployment.endpoint_url}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-card rounded-xl p-8 text-center">
            <Rocket className="w-12 h-12 mx-auto text-primary mb-4" />
            <h3 className="font-display text-lg font-semibold mb-2">No Deployments</h3>
            <p className="text-muted-foreground mb-4">Deploy a trained model to create an API endpoint</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
