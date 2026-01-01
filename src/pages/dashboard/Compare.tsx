import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { localDB } from '@/lib/localDB';
import { useAuth } from '@/hooks/useAuth';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Scale, ArrowRight, Box } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Model {
  id: string;
  name: string;
  model_type: string;
  status: string;
  accuracy: number | null;
  training_progress: number | null;
  created_at: string;
}

interface TrainingJob {
  id: string;
  model_id: string;
  epochs: number | null;
  current_epoch: number | null;
  loss: number | null;
  progress: number | null;
  status: string;
}

export default function ComparePage() {
  const { user } = useAuth();
  const [models, setModels] = useState<Model[]>([]);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [trainingData, setTrainingData] = useState<Record<string, TrainingJob[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchModels();
  }, [user]);

  useEffect(() => {
    if (selectedModels.length > 0) fetchTrainingData();
  }, [selectedModels]);

  const fetchModels = async () => {
    // Local DB fetch
    const { data } = await localDB.from('models').select('*').eq('user_id', user?.uid).order('created_at', { ascending: false });
    if (data) setModels(data as Model[]);
    setLoading(false);
  };

  const fetchTrainingData = async () => {
    // Local DB fetch for all jobs, then filter in JS since .in() is not implemented in mock
    const { data } = await localDB.from('training_jobs').select('*').eq('user_id', user?.uid);

    if (data) {
      // Filter for selected models
      const relevantJobs = (data as TrainingJob[]).filter(job => selectedModels.includes(job.model_id));

      const grouped = relevantJobs.reduce((acc, job) => {
        if (!acc[job.model_id]) acc[job.model_id] = [];
        acc[job.model_id].push(job);
        return acc;
      }, {} as Record<string, TrainingJob[]>);
      setTrainingData(grouped);
    }
  };

  const toggleModel = (id: string) => {
    setSelectedModels(prev =>
      prev.includes(id)
        ? prev.filter(m => m !== id)
        : prev.length < 4 ? [...prev, id] : prev
    );
  };

  const selectedModelData = models.filter(m => selectedModels.includes(m.id));

  const chartColors = ['hsl(var(--primary))', 'hsl(var(--neon-purple))', 'hsl(var(--accent))', 'hsl(142, 76%, 36%)'];

  const chartData = selectedModels.length > 0 ?
    Array.from({ length: 10 }, (_, i) => {
      const point: Record<string, number> = { epoch: i + 1 };
      selectedModelData.forEach((model, idx) => {
        const jobs = trainingData[model.id] || [];
        const job = jobs[0];
        if (job?.loss) {
          point[model.name] = Math.max(0.1, job.loss - (i * 0.08) + (Math.random() * 0.05));
        } else {
          point[model.name] = 1.0 - (i * 0.08) + (Math.random() * 0.05);
        }
      });
      return point;
    }) : [];

  return (
    <DashboardLayout
      title="Compare Models"
      description="Compare metrics across multiple models side by side"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Model Selection */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-display font-semibold mb-4 flex items-center gap-2">
            <Scale className="w-4 h-4 text-primary" />
            Select Models (max 4)
          </h3>
          {loading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-12 bg-muted/50 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : models.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Box className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No models available</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
              {models.map(model => (
                <div
                  key={model.id}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border transition-all cursor-pointer",
                    selectedModels.includes(model.id)
                      ? "border-primary/50 bg-primary/5"
                      : "border-border/50 hover:border-border"
                  )}
                  onClick={() => toggleModel(model.id)}
                >
                  <Checkbox
                    checked={selectedModels.includes(model.id)}
                    disabled={!selectedModels.includes(model.id) && selectedModels.length >= 4}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{model.name}</p>
                    <p className="text-xs text-muted-foreground">{model.model_type}</p>
                  </div>
                  <Badge variant={model.status === 'trained' ? 'default' : 'secondary'} className="text-xs">
                    {model.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Comparison View */}
        <div className="lg:col-span-2 space-y-6">
          {selectedModels.length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center">
              <Scale className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="font-display text-lg font-semibold mb-2">Select Models to Compare</h3>
              <p className="text-muted-foreground text-sm">
                Choose up to 4 models from the list to compare their metrics
              </p>
            </div>
          ) : (
            <>
              {/* Metrics Table */}
              <div className="glass-card rounded-xl p-5">
                <h3 className="font-display font-semibold mb-4">Metrics Comparison</h3>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Metric</TableHead>
                        {selectedModelData.map((model, idx) => (
                          <TableHead key={model.id}>
                            <div className="flex items-center gap-2">
                              <div
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: chartColors[idx] }}
                              />
                              {model.name}
                            </div>
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-medium">Type</TableCell>
                        {selectedModelData.map(model => (
                          <TableCell key={model.id}>
                            <Badge variant="outline">{model.model_type}</Badge>
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Status</TableCell>
                        {selectedModelData.map(model => (
                          <TableCell key={model.id}>
                            <Badge variant={model.status === 'trained' ? 'default' : 'secondary'}>
                              {model.status}
                            </Badge>
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Accuracy</TableCell>
                        {selectedModelData.map(model => (
                          <TableCell key={model.id}>
                            {model.accuracy ? `${(model.accuracy * 100).toFixed(1)}%` : '—'}
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Training Progress</TableCell>
                        {selectedModelData.map(model => (
                          <TableCell key={model.id}>
                            {model.training_progress ? `${model.training_progress}%` : '—'}
                          </TableCell>
                        ))}
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Final Loss</TableCell>
                        {selectedModelData.map(model => {
                          const jobs = trainingData[model.id] || [];
                          const lastJob = jobs[jobs.length - 1];
                          return (
                            <TableCell key={model.id}>
                              {lastJob?.loss?.toFixed(4) || '—'}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Loss Chart */}
              <div className="glass-card rounded-xl p-5">
                <h3 className="font-display font-semibold mb-4">Training Loss Comparison</h3>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="epoch"
                        stroke="hsl(var(--muted-foreground))"
                        tick={{ fontSize: 12 }}
                      />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Legend />
                      {selectedModelData.map((model, idx) => (
                        <Line
                          key={model.id}
                          type="monotone"
                          dataKey={model.name}
                          stroke={chartColors[idx]}
                          strokeWidth={2}
                          dot={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
