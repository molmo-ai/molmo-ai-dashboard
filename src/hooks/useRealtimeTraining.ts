import { useEffect, useState } from 'react';
import { localDB } from '@/lib/localDB';

interface TrainingJob {
  id: string;
  model_id: string;
  status: string;
  progress: number | null;
  current_epoch: number | null;
  epochs: number | null;
  loss: number | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export function useRealtimeTraining(modelId: string | undefined) {
  const [trainingJobs, setTrainingJobs] = useState<TrainingJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeJob, setActiveJob] = useState<TrainingJob | null>(null);

  useEffect(() => {
    if (!modelId) return;

    const fetchTrainingJobs = async () => {
      const { data } = await localDB
        .from('training_jobs')
        .select('*')
        .eq('model_id', modelId)
        .order('created_at', { ascending: false });

      if (data) {
        setTrainingJobs(data as TrainingJob[]);
        const active = data.find((job: any) => job.status === 'running' || job.status === 'queued');
        setActiveJob(active as TrainingJob || null);
      }
      setLoading(false);
    };

    fetchTrainingJobs();

    // Poll for updates instead of realtime
    const interval = setInterval(() => {
      fetchTrainingJobs();
    }, 2000);

    return () => clearInterval(interval);
  }, [modelId]); // Removed activeJob dependency loop

  return { trainingJobs, loading, activeJob };
}
