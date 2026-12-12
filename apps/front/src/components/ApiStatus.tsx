import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Snackbar } from '@mui/material';
import { getApiUrl } from '@/qcm/apiClient';

const PING_INTERVAL_MS = 10 * 60 * 1000;
/** Au-delà de ce délai, on suppose que le serveur (Render gratuit) sort de veille. */
const SLOW_AFTER_MS = 2500;
/** Une sortie de veille prend jusqu'à une minute environ. */
const GIVE_UP_AFTER_MS = 90 * 1000;
const RETRY_EVERY_MS = 5000;

type Status = 'ok' | 'waking' | 'down';

/**
 * Vérifie que l'API répond, au chargement puis toutes les 10 minutes.
 * Si la première réponse tarde, affiche un message « serveur en cours de démarrage »
 * au lieu de laisser croire que le site est cassé.
 */
export default function ApiStatus() {
  const [status, setStatus] = useState<Status>('ok');
  const attempt = useRef(0);

  const wake = useCallback(async () => {
    const base = getApiUrl();
    if (!base) return;
    const current = ++attempt.current;
    const startedAt = Date.now();
    const slowTimer = setTimeout(() => {
      if (attempt.current === current) setStatus('waking');
    }, SLOW_AFTER_MS);

    while (attempt.current === current) {
      try {
        const res = await fetch(`${base}/health`, { cache: 'no-store' });
        if (res.ok) {
          clearTimeout(slowTimer);
          setStatus('ok');
          return;
        }
      } catch {
        // Le serveur ne répond pas encore : on réessaie.
      }
      if (Date.now() - startedAt > GIVE_UP_AFTER_MS) {
        clearTimeout(slowTimer);
        setStatus('down');
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_EVERY_MS));
    }
    clearTimeout(slowTimer);
  }, []);

  useEffect(() => {
    void wake();
    const id = setInterval(() => void wake(), PING_INTERVAL_MS);
    return () => {
      attempt.current += 1;
      clearInterval(id);
    };
  }, [wake]);

  return (
    <Snackbar
      open={status !== 'ok'}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      {status === 'waking' ? (
        <Alert
          severity="info"
          icon={<CircularProgress size={18} />}
          role="status"
        >
          Le serveur démarre, cela peut prendre jusqu’à une minute…
        </Alert>
      ) : (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void wake()}>
              Réessayer
            </Button>
          }
        >
          Le serveur ne répond pas.
        </Alert>
      )}
    </Snackbar>
  );
}
