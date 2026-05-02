import { Box, Button as MuiButton, Card as MuiCard, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Step, StepLabel, Stepper as MuiStepper, Tab, Tabs as MuiTabs, Typography } from '@mui/material';
import type { BoxProps, ButtonProps as MuiButtonProps, CardProps as MuiCardProps, ChipProps, SxProps, Theme } from '@mui/material';
import type { HTMLAttributes, PropsWithChildren, ReactNode } from 'react';
import { studioSurfaces } from '../theme/studioTheme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = Omit<MuiButtonProps, 'color' | 'variant'> & {
  variant?: Variant;
};

export type TabItem<T extends string> = {
  id: T;
  label: string;
  description?: string;
};

const visuallyHiddenClassName = undefined;

export function Button({ variant = 'secondary', sx, ...props }: ButtonProps) {
  const muiVariant = variant === 'primary' || variant === 'danger' ? 'contained' : variant === 'secondary' ? 'outlined' : 'text';
  const color = variant === 'danger' ? 'error' : variant === 'ghost' ? 'inherit' : 'primary';
  return <MuiButton color={color} variant={muiVariant} sx={[buttonVariantSx[variant], ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} {...props} />;
}

export function Card({ sx, ...props }: MuiCardProps) {
  return <MuiCard component="section" sx={[panelSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} {...props} />;
}

export function Badge({ tone = 'neutral', sx, children, ...chipProps }: Omit<ChipProps, 'label' | 'children'> & PropsWithChildren<{ tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }>) {
  return <Chip color={toneToChipColor(tone)} label={children} size="small" sx={[chipToneSx[tone], ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} {...chipProps} />;
}

export function Progress({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  return <LinearProgress value={Math.min(100, Math.max(0, (value / max) * 100))} variant="determinate" aria-label={label} sx={{ width: '100%' }} />;
}

export function HelpText(props: HTMLAttributes<HTMLParagraphElement>) {
  return <Typography component="p" variant="caption" color="text.secondary" sx={{ m: 0 }} {...props} />;
}

export function ShortcutHint({ children }: PropsWithChildren) {
  return (
    <Box
      component="kbd"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        minHeight: 18,
        border: `1px solid ${studioSurfaces.border}`,
        borderRadius: 1,
        px: 0.75,
        color: 'text.secondary',
        bgcolor: studioSurfaces.low,
        fontSize: '0.68rem',
        fontWeight: 850
      }}
    >
      {children}
    </Box>
  );
}

export function Modal({
  title,
  open,
  onClose,
  children,
  footer
}: PropsWithChildren<{ title: string; open: boolean; onClose: () => void; footer?: ReactNode }>) {
  if (!open) {
    return null;
  }

  return (
    <Dialog fullWidth maxWidth="md" onClose={onClose} open={open}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.25 }}>
        <Typography variant="h5" component="span">{title}</Typography>
        <Button aria-label="Close dialog" variant="ghost" type="button" onClick={onClose}>
          Close
        </Button>
      </DialogTitle>
      <DialogContent>{children}</DialogContent>
      {footer ? <DialogActions sx={{ justifyContent: 'flex-end', gap: 1.25 }}>{footer}</DialogActions> : null}
    </Dialog>
  );
}

export function SegmentedProgress({
  items,
  label
}: {
  items: Array<{ id: string; label: string; state: 'pending' | 'generating' | 'review' | 'approved' | 'failed' }>;
  label: string;
}) {
  return (
    <Box aria-label={label} sx={{ display: 'flex', gap: 0.5 }}>
      {items.map((item) => (
        <Box
          component="span"
          key={item.id}
          title={item.label}
          sx={{
            flex: 1,
            height: 8,
            borderRadius: 999,
            bgcolor: segmentColorByState[item.state]
          }}
        />
      ))}
    </Box>
  );
}

export function StatusChip({
  status,
  children,
}: PropsWithChildren<{ status: 'draft' | 'rendering' | 'completed' | 'failed' | 'queued' | 'active' | 'ready'; className?: string }>) {
  return (
    <Chip
      color={statusToChipColor(status)}
      label={children}
      size="small"
      sx={statusChipSx[status]}
    />
  );
}

export function StatTile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <Box sx={{ display: 'grid', gap: 0.5, borderRadius: 1.5, p: 1.75, bgcolor: studioSurfaces.mid }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="h5" component="strong" sx={{ fontWeight: 900 }}>{value}</Typography>
      {detail ? <Typography variant="caption" color="text.secondary">{detail}</Typography> : null}
    </Box>
  );
}

export function FilterChip({
  active,
  children,
  sx,
  ...props
}: MuiButtonProps & { active?: boolean }) {
  return (
    <MuiButton
      color={active ? 'primary' : 'inherit'}
      size="small"
      variant={active ? 'contained' : 'outlined'}
      sx={[filterChipSx(active), ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
      {...props}
    >
      {children}
    </MuiButton>
  );
}

export function Stepper({ steps }: { steps: Array<{ id: string; label: string; status: 'complete' | 'active' | 'pending' }> }) {
  return (
    <MuiStepper aria-label="Pipeline stages" alternativeLabel nonLinear sx={{ mb: 2 }}>
      {steps.map((step) => (
        <Step active={step.status === 'active'} completed={step.status === 'complete'} key={step.id}>
          <StepLabel>{step.label}</StepLabel>
        </Step>
      ))}
    </MuiStepper>
  );
}

export function WorkflowStepper({
  steps,
  label = 'Creation workflow'
}: {
  steps: Array<{ id: string; label: string; status: 'complete' | 'active' | 'pending' | 'blocked'; detail?: string }>;
  label?: string;
}) {
  return (
    <Box component="ol" aria-label={label} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(5, minmax(0, 1fr))' }, gap: 1.25, m: 0, mb: 2, p: 0, listStyle: 'none' }}>
      {steps.map((step) => (
        <Box component="li" key={step.id} sx={workflowStepSx(step.status)}>
          <Typography variant="caption" sx={{ letterSpacing: '0.12em', textTransform: 'uppercase', color: 'text.secondary', fontWeight: 900 }}>{step.status}</Typography>
          <Typography component="strong" sx={{ fontWeight: 900 }}>{step.label}</Typography>
          {step.detail ? <Typography variant="caption" color="text.secondary">{step.detail}</Typography> : null}
        </Box>
      ))}
    </Box>
  );
}

export function GlassPanel({ sx, ...props }: MuiCardProps) {
  return <MuiCard component="section" sx={[glassPanelSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} {...props} />;
}

export function Toolbar({ sx, ...props }: BoxProps) {
  return <Box sx={[actionsSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]} {...props} />;
}

export function PanelHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, alignItems: 'flex-start', mb: 1.75 }}>
      <Box>
        <Typography variant="h5" component="h2">{title}</Typography>
        {description ? <Typography color="text.secondary">{description}</Typography> : null}
      </Box>
      {action}
    </Box>
  );
}

export function EmptyState({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <Box sx={{ display: 'grid', gap: 0.75 }}>
      <Typography component="strong" sx={{ fontWeight: 900 }}>{title}</Typography>
      <Typography color="text.secondary">{children}</Typography>
    </Box>
  );
}

export function Tabs<T extends string>({
  tabs,
  activeTab,
  onTabChange
}: {
  tabs: TabItem<T>[];
  activeTab: T;
  onTabChange: (tab: T) => void;
}) {
  return (
    <MuiTabs value={activeTab} onChange={(_event, value: T) => onTabChange(value)} aria-label="Studio workspace sections">
      {tabs.map((tab) => (
        <Tab
          key={tab.id}
          value={tab.id}
          label={tab.description ? `${tab.label} - ${tab.description}` : tab.label}
        />
      ))}
    </MuiTabs>
  );
}

export function Eyebrow({ children, sx }: PropsWithChildren<{ sx?: SxProps<Theme> }>) {
  return (
    <Typography
      component="p"
      variant="caption"
      sx={[{ color: 'text.secondary', fontWeight: 900, letterSpacing: '0.16em', textTransform: 'uppercase', m: 0 }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    >
      {children}
    </Typography>
  );
}

export function HeroSection({ eyebrow, title, description, actions }: { eyebrow: string; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <Box sx={{ display: { xs: 'grid', md: 'flex' }, justifyContent: 'space-between', gap: 2.25, alignItems: 'flex-start', mb: 2, p: 2.25, borderRadius: 1.75, bgcolor: studioSurfaces.low }}>
      <Box>
        <Eyebrow>{eyebrow}</Eyebrow>
        <Typography variant="h1" sx={{ my: 0.5, fontSize: 'clamp(1.7rem, 4vw, 3.6rem)' }}>{title}</Typography>
        {description ? <Typography color="text.secondary">{description}</Typography> : null}
      </Box>
      {actions ? <Actions>{actions}</Actions> : null}
    </Box>
  );
}

export function Actions({ children, sx }: PropsWithChildren<{ sx?: SxProps<Theme> }>) {
  return <Box sx={[actionsSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}>{children}</Box>;
}

export function DataRow({ selected, children, sx }: PropsWithChildren<{ selected?: boolean; sx?: SxProps<Theme> }>) {
  return (
    <Box
      component="article"
      sx={[
        {
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(220px, 1fr) auto auto auto' },
          gap: 1.5,
          alignItems: 'center',
          borderRadius: 1.25,
          p: 1.5,
          bgcolor: studioSurfaces.mid,
          boxShadow: selected ? 'inset 3px 0 0 #00f2ff' : undefined
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : [])
      ]}
    >
      {children}
    </Box>
  );
}

export function MetadataRow({ children }: PropsWithChildren) {
  return <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, color: 'text.secondary', fontSize: '0.82rem' }}>{children}</Box>;
}

export function ArtifactCard({ children, tone = 'default' }: PropsWithChildren<{ tone?: 'default' | 'user' | 'assistant' }>) {
  return (
    <Box sx={{ display: 'grid', gap: 0.75, border: `1px solid ${tone === 'user' ? 'rgb(0 242 255 / 32%)' : tone === 'assistant' ? 'rgb(126 216 170 / 32%)' : studioSurfaces.border}`, borderRadius: 1.25, p: 1.5, bgcolor: studioSurfaces.top }}>
      {children}
    </Box>
  );
}

function statusToChipColor(status: 'draft' | 'rendering' | 'completed' | 'failed' | 'queued' | 'active' | 'ready'): ChipProps['color'] {
  if (status === 'completed' || status === 'ready') {
    return 'success';
  }
  if (status === 'failed') {
    return 'error';
  }
  if (status === 'queued' || status === 'rendering') {
    return 'warning';
  }
  return 'default';
}

const panelSx: SxProps<Theme> = {
  border: `1px solid ${studioSurfaces.border}`,
  borderRadius: 1.5,
  p: 2,
  bgcolor: 'rgb(28 32 38 / 78%)'
};

const glassPanelSx: SxProps<Theme> = {
  ...panelSx,
  bgcolor: studioSurfaces.glass,
  backdropFilter: 'blur(12px)'
};

const actionsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 1,
  alignItems: 'center'
};

const buttonVariantSx: Record<Variant, SxProps<Theme>> = {
  primary: { color: '#00363a', background: 'linear-gradient(135deg, #e1fdff, #00f2ff)', '&:hover': { background: 'linear-gradient(135deg, #e1fdff, #74f5ff)' } },
  secondary: { color: '#74f5ff', bgcolor: studioSurfaces.top, borderColor: studioSurfaces.border },
  ghost: { color: 'text.secondary', borderColor: studioSurfaces.border },
  danger: { color: '#690005' }
};

const chipToneSx: Record<'neutral' | 'success' | 'warning' | 'danger' | 'info', SxProps<Theme>> = {
  neutral: { color: 'text.secondary', bgcolor: studioSurfaces.top },
  success: { color: '#003823', bgcolor: '#7ed8aa' },
  warning: { color: '#462a00', bgcolor: '#ffb95a' },
  danger: { color: '#690005', bgcolor: '#ffb4ab' },
  info: { color: '#00363a', bgcolor: '#74f5ff' }
};

const statusChipSx: Record<'draft' | 'rendering' | 'completed' | 'failed' | 'queued' | 'active' | 'ready', SxProps<Theme>> = {
  draft: chipToneSx.neutral,
  queued: chipToneSx.neutral,
  rendering: chipToneSx.warning,
  active: chipToneSx.warning,
  completed: chipToneSx.success,
  ready: chipToneSx.success,
  failed: chipToneSx.danger
};

function filterChipSx(active?: boolean): SxProps<Theme> {
  return {
    minHeight: 34,
    borderRadius: 999,
    px: 1.5,
    color: active ? '#00363a' : 'text.secondary',
    bgcolor: active ? '#00f2ff' : studioSurfaces.high,
    borderColor: studioSurfaces.border,
    '&:hover': { bgcolor: active ? '#74f5ff' : studioSurfaces.top }
  };
}

const segmentColorByState: Record<'pending' | 'generating' | 'review' | 'approved' | 'failed', string> = {
  pending: studioSurfaces.high,
  generating: '#ffb95a',
  review: '#74f5ff',
  approved: '#7ed8aa',
  failed: '#ffb4ab'
};

function workflowStepSx(status: 'complete' | 'active' | 'pending' | 'blocked'): SxProps<Theme> {
  return {
    display: 'grid',
    gap: 0.5,
    minHeight: 92,
    border: `1px solid ${status === 'complete' ? 'rgb(126 216 170 / 42%)' : status === 'active' ? 'rgb(0 242 255 / 52%)' : studioSurfaces.border}`,
    borderRadius: 1.5,
    p: 1.5,
    bgcolor: status === 'complete' ? 'rgb(126 216 170 / 9%)' : status === 'active' ? 'rgb(0 242 255 / 10%)' : studioSurfaces.low,
    opacity: status === 'blocked' ? 0.62 : 1
  };
}

function toneToChipColor(tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info'): ChipProps['color'] {
  if (tone === 'danger') {
    return 'error';
  }
  if (tone === 'neutral') {
    return 'default';
  }
  return tone;
}
