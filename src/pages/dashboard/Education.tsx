import { useState } from 'react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import {
  BookOpen,
  Play,
  Clock,
  Award,
  Lightbulb,
  Code,
  Brain,
  Layers,
  Rocket
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';

const initialCourses = [
  {
    id: 1,
    title: 'Introduction to Neural Networks',
    description: 'Learn the fundamentals of neural network architecture and training',
    duration: '2 hours',
    lessons: 8,
    progress: 75,
    icon: Brain,
    level: 'Beginner',
  },
  {
    id: 2,
    title: 'Transformer Architecture Deep Dive',
    description: 'Understand attention mechanisms and transformer models',
    duration: '3 hours',
    lessons: 12,
    progress: 30,
    icon: Layers,
    level: 'Intermediate',
  },
  {
    id: 3,
    title: 'Fine-Tuning Large Language Models',
    description: 'Master techniques for adapting pre-trained models',
    duration: '4 hours',
    lessons: 15,
    progress: 0,
    icon: Code,
    level: 'Advanced',
  },
  {
    id: 4,
    title: 'Model Deployment Best Practices',
    description: 'Learn to deploy models at scale with optimal performance',
    duration: '2.5 hours',
    lessons: 10,
    progress: 0,
    icon: Rocket,
    level: 'Intermediate',
  },
];

const tips = [
  {
    title: 'Start with smaller models',
    description: 'Begin training with smaller model architectures to iterate faster',
  },
  {
    title: 'Monitor your loss curves',
    description: 'Watch for signs of overfitting or underfitting during training',
  },
  {
    title: 'Use learning rate scheduling',
    description: 'Gradually reduce learning rate for better convergence',
  },
];

export default function EducationPage() {
  const [courses, setCourses] = useState(initialCourses);

  const completedCourses = courses.filter(c => c.progress === 100).length;
  const inProgressCourses = courses.filter(c => c.progress > 0 && c.progress < 100).length;

  const handleCourseAction = (id: number, title: string) => {
    setCourses(prev => prev.map(course => {
      if (course.id === id) {
        // Simple simulation: if 0, start it (10%). If in progress, add 10%.
        const newProgress = course.progress === 0 ? 10 : Math.min(course.progress + 10, 100);
        return { ...course, progress: newProgress };
      }
      return course;
    }));
    toast.success(`Accessed: ${title}`);
  };

  return (
    <DashboardLayout
      title="Education"
      description="Learn AI model development"
    >
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20">
              <BookOpen className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Available Courses</p>
              <p className="text-2xl font-bold">{courses.length}</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent/20">
              <Play className="w-5 h-5 text-accent" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">In Progress</p>
              <p className="text-2xl font-bold">{inProgressCourses}</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-500/20">
              <Award className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Completed</p>
              <p className="text-2xl font-bold">{completedCourses}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Courses */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="font-display font-semibold text-lg">Courses</h3>
          <div className="space-y-3">
            {courses.map((course) => (
              <div key={course.id} className="glass-card rounded-xl p-4">
                <div className="flex gap-4">
                  <div className="p-3 rounded-xl bg-primary/10 h-fit">
                    <course.icon className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h4 className="font-medium">{course.title}</h4>
                        <p className="text-sm text-muted-foreground">{course.description}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${course.level === 'Beginner' ? 'bg-green-500/20 text-green-500' :
                        course.level === 'Intermediate' ? 'bg-accent/20 text-accent' :
                          'bg-primary/20 text-primary'
                        }`}>
                        {course.level}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" /> {course.duration}
                      </span>
                      <span>{course.lessons} lessons</span>
                    </div>
                    {course.progress > 0 && (
                      <div className="mb-3">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-muted-foreground">Progress</span>
                          <span>{course.progress}%</span>
                        </div>
                        <Progress value={course.progress} className="h-2" />
                      </div>
                    )}
                    <Button
                      size="sm"
                      variant={course.progress > 0 ? 'default' : 'outline'}
                      onClick={() => handleCourseAction(course.id, course.title)}
                    >
                      <Play className="w-4 h-4 mr-2" />
                      {course.progress > 0 ? 'Continue' : 'Start Course'}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tips & Resources */}
        <div className="space-y-6">
          <div className="glass-card rounded-xl p-6">
            <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-accent" />
              Quick Tips
            </h3>
            <div className="space-y-4">
              {tips.map((tip, index) => (
                <div key={index} className="border-l-2 border-primary pl-3">
                  <h4 className="font-medium text-sm">{tip.title}</h4>
                  <p className="text-xs text-muted-foreground">{tip.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-xl p-6">
            <h3 className="font-display font-semibold text-lg mb-4">Resources</h3>
            <div className="space-y-2">
              <a href="#" className="block p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <p className="font-medium text-sm">Documentation</p>
                <p className="text-xs text-muted-foreground">API reference and guides</p>
              </a>
              <a href="#" className="block p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <p className="font-medium text-sm">Research Papers</p>
                <p className="text-xs text-muted-foreground">Latest AI research</p>
              </a>
              <a href="#" className="block p-3 rounded-lg hover:bg-muted/50 transition-colors">
                <p className="font-medium text-sm">Community Forum</p>
                <p className="text-xs text-muted-foreground">Connect with other developers</p>
              </a>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
