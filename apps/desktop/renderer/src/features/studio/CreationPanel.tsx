import { CharacterManager } from '../character-manager/CharacterManager';
import { StoryEditor } from '../story-editor/StoryEditor';

type CreationPanelProps = {
  script: string;
  onScriptChange: (script: string) => void;
};

export function CreationPanel({ script, onScriptChange }: CreationPanelProps) {
  return (
    <div className="creation-column">
      <StoryEditor script={script} onScriptChange={onScriptChange} />
      <CharacterManager />
    </div>
  );
}
