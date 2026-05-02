import { Badge, Button, Card, PanelHeader } from '../../components/ui';

export function CharacterManager() {
  return (
    <Card>
      <PanelHeader title="Character Manager" description="Track visual references, behavior traits, and continuity constraints." />
      <article className="model-card">
        <div>
          <strong>Mira</strong>
          <p>Red coat, short black hair, calm and observant.</p>
        </div>
        <Badge tone="success">bound</Badge>
      </article>
      <Button variant="secondary" type="button">Add Character</Button>
    </Card>
  );
}
