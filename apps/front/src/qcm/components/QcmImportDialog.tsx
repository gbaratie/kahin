import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { MAX_QUIZ_IMPORT_BYTES, parseQuizImport } from '@/qcm/quizImport';

type Props = {
  onClose: () => void;
  onLoad: (draft: ReturnType<typeof parseQuizImport>) => void;
};

export default function QcmImportDialog({ onClose, onLoad }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_QUIZ_IMPORT_BYTES) {
      setError('Le fichier dépasse la limite de 256 Kio.');
      return;
    }
    setReading(true);
    setError('');
    try {
      setText(await file.text());
    } catch {
      setError('Impossible de lire ce fichier.');
    } finally {
      setReading(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="qcm-import-title"
    >
      <DialogTitle id="qcm-import-title">Importer un QCM JSON</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <Typography>
            Collez le JSON du QCM ou choisissez un fichier. Le contenu
            remplacera le brouillon affiché, sans rien enregistrer. Vous pourrez
            le relire avant de le créer.
          </Typography>
          <Button component="label" variant="outlined" disabled={reading}>
            Choisir un fichier JSON
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                void readFile(file);
              }}
            />
          </Button>
          <TextField
            label="JSON du QCM"
            fullWidth
            multiline
            minRows={5}
            maxRows={12}
            value={text}
            disabled={reading}
            onChange={(event) => {
              setText(event.target.value);
              setError('');
            }}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Annuler</Button>
        <Button
          variant="contained"
          disabled={reading || !text.trim()}
          onClick={() => {
            try {
              onLoad(parseQuizImport(text));
            } catch (reason) {
              setError(
                reason instanceof Error ? reason.message : 'Import impossible.'
              );
            }
          }}
        >
          Charger pour relecture
        </Button>
      </DialogActions>
    </Dialog>
  );
}
