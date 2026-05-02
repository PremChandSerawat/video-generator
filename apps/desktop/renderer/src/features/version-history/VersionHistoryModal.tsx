import { Box, Stack, Typography } from '@mui/material';
import { Button, Modal } from '../../components/ui';
import { Eyebrow } from '../../components/ui';
import type { VersionHistoryEntry } from '../../lib/studioState';

type VersionHistoryModalProps = {
  open: boolean;
  versions: VersionHistoryEntry[];
  onClose: () => void;
};

export function VersionHistoryModal({ open, versions, onClose }: VersionHistoryModalProps) {
  return (
    <Modal
      footer={<Button variant="primary" type="button" onClick={onClose}>Done</Button>}
      onClose={onClose}
      open={open}
      title="Version History"
    >
      <Stack sx={{ gap: 1.25 }}>
        {versions.map((version) => (
          <Box component="article" key={version.id} sx={{ borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
            <Box>
              <Eyebrow>{version.timestamp}</Eyebrow>
              <Typography variant="h6">{version.label}</Typography>
            </Box>
            {version.changes.map((change) => (
              <Box key={change.label} sx={{ borderRadius: 1.25, p: 1.5, mt: 1, bgcolor: '#262a31' }}>
                <Typography component="strong" sx={{ fontWeight: 900 }}>{change.label}</Typography>
                <Typography color="text.secondary"><Box component="span" color="text.disabled">Previous:</Box> {change.previous}</Typography>
                <Typography color="text.secondary"><Box component="span" color="text.disabled">Current:</Box> {change.current}</Typography>
              </Box>
            ))}
          </Box>
        ))}
      </Stack>
    </Modal>
  );
}
