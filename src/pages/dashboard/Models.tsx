import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { ModelCard } from '@/components/dashboard/ModelCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, Box } from 'lucide-react';
import { localDB, Model } from '@/lib/localDB';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function ModelsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newModel, setNewModel] = useState({ name: '', model_type: 'transformer' });

  useEffect(() => {
    if (user) fetchModels();
  }, [user]);

  const fetchModels = async () => {
    // Local DB fetch
    const { data } = await localDB.from('models').select('*').eq('user_id', user?.uid).order('created_at', { ascending: false });
    if (data) setModels(data as Model[]);
    setLoading(false);
  };

  const createModel = async () => {
    if (!newModel.name.trim()) return toast.error('Please enter a model name');
    if (!user?.uid) return toast.error('User not authenticated');

    // Local DB insert
    await localDB.from('models').insert({
      ...newModel,
      user_id: user?.uid,
      status: 'draft',
      description: 'New AI Model',
      parameters: {},
      accuracy: 0,
      training_progress: 0
    });

    toast.success('Model created successfully!');
    setDialogOpen(false);
    setNewModel({ name: '', model_type: 'transformer' });
    fetchModels();
  };

  const deleteModel = async (id: string) => {
    await localDB.from('models').delete().eq('id', id);
    toast.success('Model deleted');
    fetchModels();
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

  const filtered = models.filter(m => m.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <DashboardLayout title="Models" description="Manage your AI models" actions={
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <Button className="bg-gradient-to-r from-primary to-neon-purple"><Plus className="w-4 h-4 mr-2" />New Model</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Create New Model</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-4">
            <div><Label>Name</Label><Input value={newModel.name} onChange={e => setNewModel({ ...newModel, name: e.target.value })} placeholder="My Model" /></div>
            <div><Label>Type</Label>
              <Select value={newModel.model_type} onValueChange={v => setNewModel({ ...newModel, model_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="transformer">Transformer</SelectItem>
                  <SelectItem value="cnn">CNN</SelectItem>
                  <SelectItem value="rnn">RNN</SelectItem>
                  <SelectItem value="gan">GAN</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={createModel} className="w-full">Create Model</Button>
          </div>
        </DialogContent>
      </Dialog>
    }>
      <div className="mb-6"><div className="relative max-w-md"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search models..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" /></div></div>
      {loading ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{[...Array(6)].map((_, i) => <div key={i} className="glass-card rounded-xl p-5 h-32 animate-pulse" />)}</div> :
        filtered.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filtered.map(m => <ModelCard key={m.id} model={m} onTrain={() => handleTrain(m.id)} onDelete={() => deleteModel(m.id)} />)}</div> :
          <div className="glass-card rounded-xl p-12 text-center"><Box className="w-12 h-12 mx-auto text-muted-foreground mb-4" /><h3 className="font-display text-lg font-semibold mb-2">No models found</h3><p className="text-muted-foreground">Create your first model to get started</p></div>}
    </DashboardLayout>
  );
}
