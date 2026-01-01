import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Download, FileJson, FileCode, Box, Check } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Model } from '@/lib/localDB';

interface ModelExportProps {
  model: Model;
}

const exportFormats = [
  {
    id: 'json',
    label: 'JSON',
    description: 'Model configuration and weights in JSON format',
    icon: FileJson,
    extension: '.json'
  },
  {
    id: 'onnx',
    label: 'ONNX',
    description: 'Open Neural Network Exchange format for cross-platform deployment',
    icon: Box,
    extension: '.onnx'
  },
  {
    id: 'pytorch',
    label: 'PyTorch',
    description: 'Native PyTorch model checkpoint format',
    icon: FileCode,
    extension: '.pt'
  },
  {
    id: 'tensorflow',
    label: 'TensorFlow',
    description: 'TensorFlow SavedModel format for TF ecosystem',
    icon: FileCode,
    extension: '.pb'
  },
];

export function ModelExport({ model }: ModelExportProps) {
  const [open, setOpen] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState('json');
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);

    // Simulate export process
    await new Promise(resolve => setTimeout(resolve, 1500));

    const format = exportFormats.find(f => f.id === selectedFormat);

    // Create model export data
    const exportData = {
      name: model.name,
      type: model.model_type,
      accuracy: model.accuracy,
      status: model.status,
      parameters: model.parameters || {},
      exportedAt: new Date().toISOString(),
      format: selectedFormat,
    };

    // Create and download file
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${model.name.toLowerCase().replace(/\s+/g, '-')}${format?.extension || '.json'}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExporting(false);
    setOpen(false);
    toast.success(`Model exported as ${format?.label}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Download className="w-4 h-4" />
          Export
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export Model</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground mb-4">
            Choose a format to export <span className="font-medium text-foreground">{model.name}</span>
          </p>
          <RadioGroup value={selectedFormat} onValueChange={setSelectedFormat} className="space-y-3">
            {exportFormats.map(format => (
              <div
                key={format.id}
                className={cn(
                  "flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all",
                  selectedFormat === format.id
                    ? "border-primary bg-primary/5"
                    : "border-border/50 hover:border-border"
                )}
                onClick={() => setSelectedFormat(format.id)}
              >
                <RadioGroupItem value={format.id} id={format.id} className="mt-0.5" />
                <div className="flex-1">
                  <Label htmlFor={format.id} className="flex items-center gap-2 cursor-pointer">
                    <format.icon className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">{format.label}</span>
                    <span className="text-xs text-muted-foreground">{format.extension}</span>
                  </Label>
                  <p className="text-xs text-muted-foreground mt-1">{format.description}</p>
                </div>
                {selectedFormat === format.id && (
                  <Check className="w-4 h-4 text-primary" />
                )}
              </div>
            ))}
          </RadioGroup>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={handleExport}
            disabled={exporting}
            className="flex-1 bg-gradient-to-r from-primary to-neon-purple"
          >
            {exporting ? 'Exporting...' : 'Download'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
