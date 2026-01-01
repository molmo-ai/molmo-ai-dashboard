import { useState } from 'react';
import { localDB, Model } from '@/lib/localDB';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Copy, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

interface ModelCloneProps {
  model: Model;
  variant?: 'default' | 'outline' | 'ghost';
}

export function ModelClone({ model, variant = 'outline' }: ModelCloneProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [newName, setNewName] = useState(`${model.name} (Copy)`);

  const handleClone = async () => {
    if (!user || !newName.trim()) return;

    setCloning(true);
    try {
      const { data } = await localDB.from('models').insert({
        name: newName.trim(),
        model_type: model.model_type,
        description: model.description,
        parameters: model.parameters,
        user_id: user.uid,
        status: 'draft',
        accuracy: null,
        training_progress: 0
      }).select().single();

      toast.success('Model cloned successfully!');
      setOpen(false);
      navigate(`/dashboard/models/${data.id}`);
    } catch (error) {
      toast.error('Failed to clone model');
      console.error(error);
    } finally {
      setCloning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size="sm">
          <Copy className="w-4 h-4 mr-2" />
          Clone
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clone Model</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div>
            <Label>New Model Name</Label>
            <Input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Enter name for cloned model"
            />
          </div>
          <div className="text-sm text-muted-foreground">
            <p>This will create a copy of <strong>{model.name}</strong> with:</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Same model type ({model.model_type})</li>
              <li>Same configuration and parameters</li>
              <li>Fresh training status (draft)</li>
            </ul>
          </div>
          <Button
            onClick={handleClone}
            className="w-full"
            disabled={cloning || !newName.trim()}
          >
            {cloning ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Cloning...
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 mr-2" />
                Clone Model
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
