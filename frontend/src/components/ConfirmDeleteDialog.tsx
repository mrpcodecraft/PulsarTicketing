import { useId } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';

interface ConfirmDeleteDialogProps {
  open: boolean;
  title: string;
  description: string;
  error?: string | null;
  isDeleting?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteDialog({
  open,
  title,
  description,
  error,
  isDeleting = false,
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const titleId = useId();
  const descId = useId();

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!isDeleting) onCancel();
      }}
      aria-labelledby={titleId}
      aria-describedby={descId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" role="alert" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <DialogContentText id={descId}>{description}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        {/* Put initial focus on the safe action in destructive confirmations */}
        <Button type="button" autoFocus onClick={onCancel} disabled={isDeleting}>
          Cancel
        </Button>
        <Button type="button" color="error" variant="contained" onClick={onConfirm} disabled={isDeleting}>
          {isDeleting ? 'Removing...' : 'Remove user'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
