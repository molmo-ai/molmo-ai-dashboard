import { cn } from '@/lib/utils';
import { Box, MoreVertical, Play, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { localDB, Model } from '@/lib/localDB';

interface ModelCardProps {
  model: Model;
  onTrain?: () => void;
  onDelete?: () => void;
}

export function ModelCard({ model, onTrain, onDelete }: ModelCardProps) {
  const navigate = useNavigate();

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'deployed':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'training':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'ready':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'draft':
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  const handleCardClick = () => {
    navigate(`/dashboard/models/${model.id}`);
  };

  return (
    <div
      className="glass-card rounded-xl p-5 hover:border-primary/30 transition-all duration-300 group cursor-pointer"
      onClick={handleCardClick}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
            <Box className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="font-medium text-foreground group-hover:text-primary transition-colors">
              {model.name}
            </h3>
            <p className="text-xs text-muted-foreground capitalize">{model.model_type}</p>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleCardClick(); }}>
              <ExternalLink className="w-4 h-4 mr-2" />
              View Details
            </DropdownMenuItem>
            {model.status !== 'training' && (
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onTrain?.(); }}>
                <Play className="w-4 h-4 mr-2" />
                Train
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDelete?.(); }} className="text-destructive">
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Progress bar for training */}
      {model.status === 'training' && model.training_progress !== undefined && (
        <div className="mb-4">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-muted-foreground">Training progress</span>
            <span className="text-primary font-medium">{model.training_progress}%</span>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
              style={{ width: `${model.training_progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <Badge variant="outline" className={cn("text-xs", getStatusColor(model.status))}>
          {model.status}
        </Badge>
        {model.accuracy != null && (
          <span className="text-xs text-muted-foreground">
            Accuracy: <span className="text-foreground font-medium">{model.accuracy}%</span>
          </span>
        )}
      </div>
    </div>
  );
}
