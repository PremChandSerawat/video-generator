import { Badge, Card, PanelHeader } from '../../components/ui';

type StoryEditorProps = {
  script: string;
  onScriptChange: (script: string) => void;
};

export function StoryEditor({ script, onScriptChange }: StoryEditorProps) {
  return (
    <Card id="story">
      <PanelHeader
        title="Story Editor"
        description="Draft scripts, save versions, and prepare scenes."
        action={<Badge tone="info">Version 1</Badge>}
      />
      <textarea
        aria-label="Script draft"
        rows={8}
        placeholder="Write your story here..."
        value={script}
        onChange={(event) => onScriptChange(event.target.value)}
      />
    </Card>
  );
}
