import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Box,
  Sparkles,
  Settings,
  Rocket,
  BarChart3,
  BookOpen,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Scale,
  Layers
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

const navItems = [
  { icon: LayoutDashboard, label: 'Overview', href: '/dashboard' },
  { icon: Box, label: 'Models', href: '/dashboard/models' },
  { icon: Scale, label: 'Compare', href: '/dashboard/compare' },
  { icon: Layers, label: 'Batch Training', href: '/dashboard/batch-training' },
  { icon: Sparkles, label: 'Training', href: '/dashboard/training' },
  { icon: Rocket, label: 'Deployments', href: '/dashboard/deployments' },
  { icon: BarChart3, label: 'Analytics', href: '/dashboard/analytics' },
  { icon: BookOpen, label: 'Education', href: '/dashboard/education' },
  { icon: Settings, label: 'Settings', href: '/dashboard/settings' },
];

interface DashboardSidebarProps {
  collapsed?: boolean;
  setCollapsed?: (collapsed: boolean) => void;
}

export function DashboardSidebar({ collapsed = false, setCollapsed }: DashboardSidebarProps) {
  const location = useLocation();
  const { signOut, user } = useAuth();
  // We use internal state only if setCollapsed isn't provided (fallback/mobile usage)
  const [internalCollapsed, setInternalCollapsed] = useState(false);

  const isCollapsed = setCollapsed ? collapsed : internalCollapsed;
  const toggleCollapse = () => {
    if (setCollapsed) {
      setCollapsed(!collapsed);
    } else {
      setInternalCollapsed(!internalCollapsed);
    }
  };

  // Hide toggle on mobile/Sheet view where setCollapsed might be undefined often, or just style it
  const isMobile = !setCollapsed;

  return (
    <aside
      className={cn(
        "h-full bg-sidebar transition-all duration-300 z-50 flex flex-col",
        // If it's the desktop fixed sidebar
        setCollapsed ? "fixed left-0 top-0 border-r border-sidebar-border" : "w-full",
        // Width control for desktop fixed
        setCollapsed && (collapsed ? "w-16" : "w-64")
      )}
    >
      {/* Logo */}
      <div className={cn(
        "h-16 flex items-center border-b border-sidebar-border relative transition-all duration-300 flex-shrink-0",
        isCollapsed ? "justify-center px-0" : "justify-between px-4"
      )}>
        <Link to="/dashboard" className="flex items-center justify-center">
          <div className="h-12 flex items-center justify-center shrink-0">
            <img src="/logo.webp" alt="Molmo AI Logo" className="h-full w-auto object-contain" />
          </div>
        </Link>
        {!isMobile && (
          <button
            onClick={toggleCollapse}
            className={cn(
              "p-1.5 rounded-lg text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors",
              isCollapsed ? "absolute -right-3 top-1/2 -translate-y-1/2 bg-sidebar border border-sidebar-border shadow-sm z-50" : ""
            )}
          >
            {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.href ||
            (item.href !== '/dashboard' && location.pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200",
                isActive
                  ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-lg shadow-primary/20"
                  : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent",
                isCollapsed && "justify-center px-2"
              )}
              title={isCollapsed ? item.label : undefined}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              {!isCollapsed && <span className="text-sm font-medium">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User section */}
      <div className={cn(
        "p-3 border-t border-sidebar-border mt-auto",
        isCollapsed ? "flex flex-col items-center" : ""
      )}>
        {!isCollapsed && user && (
          <Link to="/dashboard/settings" className="flex items-center gap-3 px-3 py-2 mb-2 hover:bg-sidebar-accent rounded-lg transition-colors cursor-pointer w-full">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/30 to-accent/30 flex items-center justify-center shrink-0">
              <span className="text-sm font-medium text-foreground">
                {user.email?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">
                {user.displayName || 'User'}
              </p>
              <p className="text-xs text-sidebar-foreground/50 truncate">{user.email}</p>
            </div>
          </Link>
        )}
        <Button
          onClick={signOut}
          variant="ghost"
          className={cn(
            "w-full text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent",
            isCollapsed ? "justify-center px-0 h-10 w-10" : "justify-start"
          )}
          title="Sign out"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCollapsed && <span className="ml-2">Sign out</span>}
        </Button>
      </div>
    </aside>
  );
}
