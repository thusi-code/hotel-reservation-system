import { useState } from 'react';
import { confirmLogout as askToLogout, showError } from '@/lib/alerts';

// Both layout controls must share the lock, including while awaiting confirmation.
let logoutPending = false;

export default function useLogout(onLogout, confirmLogout, onSuccess) {
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState('');

    const handleLogout = async () => {
        if (logoutPending || typeof onLogout !== 'function') return;

        logoutPending = true;
        try {
            if (confirmLogout && !(await askToLogout())) return;

            setIsLoggingOut(true);
            setLogoutError('');
            await onLogout();
            onSuccess();
        } catch {
            const message = 'Unable to log out. Please try again.';
            setLogoutError(message);
            setIsLoggingOut(false);
            await showError({ title: 'Logout failed', message });
        } finally {
            setIsLoggingOut(false);
            logoutPending = false;
        }
    };

    return { handleLogout, isLoggingOut, logoutError };
}
