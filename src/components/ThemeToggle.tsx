import { Moon, Sun } from 'lucide-react';
import type { ThemeApi } from '../lib/theme';
import { IconButton } from './ui';

export function ThemeToggle({ theme, className = '' }: { theme: ThemeApi; className?: string }) {
  const dark = theme.theme === 'dark';
  return (
    <IconButton label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={theme.toggle} aria-pressed={dark} className={className}>
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </IconButton>
  );
}
