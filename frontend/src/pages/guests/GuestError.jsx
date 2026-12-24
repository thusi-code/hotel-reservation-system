import { CircleAlert } from "lucide-react";
import Button from "@/components/ui/Button";

export default function GuestError({ message, retry }) {
    return (
        <div className="space-y-3 border-t px-5 py-12 text-center">
            <CircleAlert className="mx-auto text-destructive" aria-hidden="true" />
            <h2 className="font-semibold">Unable to load guest information</h2>
            <p role="alert" className="text-destructive">{message}</p>
            <Button text="Retry" onClick={retry} />
        </div>
    );
}
