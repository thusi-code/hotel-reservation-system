import { useEffect, useState } from "react";
import { guestError } from "@/services/guests.service";

export default function useGuestData(load, value, delay = 0) {
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const request = { value, revision, load };
        const timer = setTimeout(async () => {
            try {
                const data = await load(value, signal);
                if (!signal.aborted) setResult({ ...request, data });
            } catch (error) {
                if (!signal.aborted) setResult({ ...request, error: guestError(error) });
            }
        }, delay);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [load, value, delay, revision]);

    const current = result?.value === value && result.revision === revision && result.load === load;
    return {
        data: current ? result.data : null,
        error: current ? result.error : null,
        loading: !current,
        refresh: () => setRevision(previous => previous + 1)
    };
}
