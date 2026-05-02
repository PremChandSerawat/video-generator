import { Box, Stack, Typography } from '@mui/material';
import { Button, ShortcutHint } from '../../components/ui';
import type { StudioView } from '../../lib/studioState';
import type { PropsWithChildren } from 'react';

type NavItem = {
  id: StudioView;
  label: string;
  icon: string;
};

const navItems: NavItem[] = [
  { id: 'workspace', label: 'Workspace', icon: '◈' },
  { id: 'models', label: 'Models', icon: '⬡' },
  { id: 'projects', label: 'Projects', icon: '▦' },
  { id: 'gallery', label: 'Gallery', icon: '▧' },
  { id: 'job-detail', label: 'Review', icon: '◎' },
  { id: 'queue', label: 'Queue', icon: '☷' },
  { id: 'share', label: 'Publish', icon: '↗' }
];

type StudioNavShellProps = PropsWithChildren<{
  activeView: StudioView;
  onCommandOpen: () => void;
  onViewChange: (view: StudioView) => void;
}>;

export function StudioNavShell({ activeView, children, onCommandOpen, onViewChange }: StudioNavShellProps) {
  return (
    <Box
      component="main"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: '244px minmax(0, 1fr)' },
        minHeight: '100vh'
      }}
    >
      <Box
        component="aside"
        aria-label="AI Video Studio navigation"
        sx={{
          position: { xs: 'static', lg: 'sticky' },
          top: 0,
          display: 'grid',
          gridTemplateRows: { xs: 'auto', lg: 'auto 1fr auto' },
          gap: 2.25,
          height: { xs: 'auto', lg: '100vh' },
          p: 2,
          bgcolor: '#1c2026'
        }}
      >
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center', p: 1.25, borderRadius: 1.25, bgcolor: '#262a31' }}>
          <Box
            component="span"
            sx={{
              display: 'grid',
              placeItems: 'center',
              width: 40,
              height: 40,
              borderRadius: 1,
              color: '#00363a',
              background: 'linear-gradient(135deg, #e1fdff, #00f2ff)',
              fontWeight: 950
            }}
          >
            LS
          </Box>
          <Box sx={{ display: { xs: 'block', lg: 'block' } }}>
            <Typography component="strong" sx={{ fontWeight: 900 }}>Latent Studio</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Obsidian Command</Typography>
          </Box>
        </Stack>
        <Box component="nav" sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, 1fr)', lg: '1fr' }, alignContent: 'start', gap: 1 }}>
          {navItems.map((item) => (
            <Box
              component="button"
              aria-current={activeView === item.id ? 'page' : undefined}
              key={item.id}
              onClick={() => onViewChange(item.id)}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', lg: '30px 1fr' },
                justifyItems: { xs: 'center', lg: 'start' },
                gap: 1.25,
                alignItems: 'center',
                minHeight: 44,
                border: 0,
                borderRadius: 1,
                p: 1.25,
                color: activeView === item.id ? 'text.primary' : 'text.secondary',
                bgcolor: activeView === item.id ? '#262a31' : 'transparent',
                boxShadow: activeView === item.id ? 'inset 3px 0 0 #00f2ff' : undefined,
                textAlign: 'left',
                cursor: 'pointer'
              }}
              type="button"
            >
              <span>{item.icon}</span>
              <Typography component="strong" sx={{ fontWeight: 900, display: { xs: 'none', lg: 'block' } }}>{item.label}</Typography>
            </Box>
          ))}
        </Box>
        <Stack sx={{ gap: 1.25, display: { xs: 'none', lg: 'grid' } }}>
          <Button variant="primary" type="button" onClick={() => onViewChange('models')}>
            Add Model
          </Button>
          <Button variant="ghost" type="button" onClick={onCommandOpen}>
            Command <ShortcutHint>Ctrl K</ShortcutHint>
          </Button>
          <Typography variant="caption" color="text.secondary">Local-first render control room</Typography>
        </Stack>
      </Box>
      <Box component="section" sx={{ minWidth: 0, p: { xs: 1.25, lg: 2.25 } }}>{children}</Box>
    </Box>
  );
}
