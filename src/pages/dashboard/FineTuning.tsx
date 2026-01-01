import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Settings, Upload, Zap, Database, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';

export default function FineTuningPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [learningRate, setLearningRate] = useState([0.001]);
  const [batchSize, setBatchSize] = useState([32]);
  const [epochs, setEpochs] = useState([10]);

  const { data: trainedModels } = useQuery({
    queryKey: ['trained-models', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('models')
        .select('*')
        .eq('user_id', user?.id)
        .in('status', ['trained', 'deployed']);

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const startFineTuning = useMutation({
    mutationFn: async () => {
      if (!selectedModel) throw new Error('No model selected');

      const { data, error } = await supabase
        .from('training_jobs')
        .insert({
          model_id: selectedModel,
          user_id: user?.id,
          status: 'running',
          epochs: epochs[0],
          current_epoch: 0,
          progress: 0,
          started_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      await supabase
        .from('models')
        .update({ 
          status: 'training',
          parameters: {
            learning_rate: learningRate[0],
            batch_size: batchSize[0],
            epochs: epochs[0],
          }
        })
        .eq('id', selectedModel);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trained-models'] });
      toast.success('Fine-tuning started!');
      setSelectedModel(null);
    },
    onError: () => {
      toast.error('Failed to start fine-tuning');
    },
  });

  return (
    <DashboardLayout 
      title="Fine-tuning" 
      description="Optimize your models with custom datasets"
    >
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Model Selection */}
        <div className="glass-card rounded-xl p-6">
          <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" />
            Select Model
          </h3>
          
          {trainedModels && trainedModels.length > 0 ? (
            <div className="space-y-2">
              {trainedModels.map((model) => (
                <button
                  key={model.id}
                  onClick={() => setSelectedModel(model.id)}
                  className={`w-full p-4 rounded-lg border text-left transition-all ${
                    selectedModel === model.id 
                      ? 'border-primary bg-primary/10' 
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">{model.name}</h4>
                      <p className="text-sm text-muted-foreground">{model.model_type}</p>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {model.accuracy ? `${(model.accuracy * 100).toFixed(1)}% acc` : 'No accuracy'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Settings className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No trained models available</p>
              <p className="text-sm text-muted-foreground">Train a model first to fine-tune it</p>
            </div>
          )}
        </div>

        {/* Configuration */}
        <div className="space-y-6">
          {/* Dataset Upload */}
          <div className="glass-card rounded-xl p-6">
            <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
              <Database className="w-5 h-5 text-accent" />
              Dataset
            </h3>
            <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors cursor-pointer">
              <Upload className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                Drag & drop your dataset or click to browse
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Supports CSV, JSON, JSONL formats
              </p>
            </div>
          </div>

          {/* Hyperparameters */}
          <div className="glass-card rounded-xl p-6">
            <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
              <Zap className="w-5 h-5 text-primary" />
              Hyperparameters
            </h3>
            
            <div className="space-y-6">
              <div>
                <div className="flex justify-between mb-2">
                  <Label>Learning Rate</Label>
                  <span className="text-sm text-muted-foreground">{learningRate[0]}</span>
                </div>
                <Slider
                  value={learningRate}
                  onValueChange={setLearningRate}
                  min={0.0001}
                  max={0.1}
                  step={0.0001}
                />
              </div>

              <div>
                <div className="flex justify-between mb-2">
                  <Label>Batch Size</Label>
                  <span className="text-sm text-muted-foreground">{batchSize[0]}</span>
                </div>
                <Slider
                  value={batchSize}
                  onValueChange={setBatchSize}
                  min={8}
                  max={128}
                  step={8}
                />
              </div>

              <div>
                <div className="flex justify-between mb-2">
                  <Label>Epochs</Label>
                  <span className="text-sm text-muted-foreground">{epochs[0]}</span>
                </div>
                <Slider
                  value={epochs}
                  onValueChange={setEpochs}
                  min={1}
                  max={100}
                  step={1}
                />
              </div>
            </div>
          </div>

          <Button 
            className="w-full" 
            size="lg"
            disabled={!selectedModel}
            onClick={() => startFineTuning.mutate()}
          >
            <Zap className="w-4 h-4 mr-2" />
            Start Fine-tuning
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
