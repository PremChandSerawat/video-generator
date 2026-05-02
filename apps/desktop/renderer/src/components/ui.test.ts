import { describe, expect, it } from 'vitest';
import { Button, StatusChip, WorkflowStepper } from './ui';

describe('MUI-backed UI primitives', () => {
  it('maps the app button variants onto MUI button props and sx styles', () => {
    const button = Button({ variant: 'primary', children: 'Generate' });

    expect(button.props.variant).toBe('contained');
    expect(button.props.color).toBe('primary');
    expect(button.props.sx[0]).toMatchObject({ color: '#00363a' });
  });

  it('renders status chips through MUI chip props and sx styles', () => {
    const chip = StatusChip({ status: 'ready', children: 'ready' });

    expect(chip.props.label).toBe('ready');
    expect(chip.props.color).toBe('success');
    expect(chip.props.sx).toMatchObject({ color: '#003823' });
  });

  it('renders workflow steps with theme-aware sx styles', () => {
    const stepper = WorkflowStepper({
      steps: [
        { id: 'model', label: 'Choose Model', status: 'complete', detail: 'Ready' },
        { id: 'generate', label: 'Generate Scenes', status: 'active', detail: '0/3 generated' }
      ]
    });

    expect(stepper.props.sx).toMatchObject({ display: 'grid' });
    expect(stepper.props.children[0].props.sx).toMatchObject({ bgcolor: 'rgb(126 216 170 / 9%)' });
    expect(stepper.props.children[1].props.sx).toMatchObject({ bgcolor: 'rgb(0 242 255 / 10%)' });
  });
});
