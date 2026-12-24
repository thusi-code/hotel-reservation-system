import { useRef, useState } from "react";
import { Mail, Phone, User } from "lucide-react";

import Button from "@/components/ui/Button";
import FormInput from "@/components/ui/FormInput";
import { showError } from "@/lib/alerts";
import { guestError, saveGuest } from "@/services/guests.service";
import GuestDialog from "./GuestDialog";

function initialValues(guest) {
    return {
        full_name: guest?.full_name ?? "",
        phone: guest?.phone ?? "",
        email: guest?.email ?? ""
    };
}

function validate({ full_name, phone, email }) {
    const errors = {};
    if (!full_name || full_name.includes("\0") || Array.from(full_name).length > 100) {
        errors.full_name = "Enter a full name of up to 100 characters.";
    }
    if (phone.length > 20 || !/^\+?[\d ().-]*\d[\d ().-]*$/.test(phone)) {
        errors.phone = "Enter a phone number of up to 20 characters.";
    }
    const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
    if (email && (email.includes("\0") || Array.from(email).length > 255 || !emailPattern.test(email))) {
        errors.email = "Enter a valid email address of up to 255 characters.";
    }
    return errors;
}

export default function GuestEditor({ guest, onClose, onSaved }) {
    const dialog = useRef(null);
    const [values, setValues] = useState(() => initialValues(guest));
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);

    function field(name) {
        return {
            name,
            value: values[name],
            error: errors[name],
            className: "mb-0 min-w-0",
            labelClassName: "gap-2 [&_svg]:text-muted-foreground",
            inputClassName: "h-10 rounded-xl",
            onChange: event => {
                setValues({ ...values, [name]: event.target.value });
                setErrors({ ...errors, [name]: "", form: "" });
            }
        };
    }

    async function submit(event) {
        event.preventDefault();
        if (saving) return;

        const changes = {
            full_name: values.full_name.trim(),
            phone: values.phone.trim(),
            email: values.email.trim() || null
        };
        const validation = validate(changes);
        setErrors(validation);
        if (Object.keys(validation).length) return;

        if (guest) {
            for (const key of Object.keys(changes)) {
                if (changes[key] === guest[key]) delete changes[key];
            }
            if (!Object.keys(changes).length) {
                setErrors({ form: "Change at least one field before saving." });
                return;
            }
        }

        setSaving(true);
        try {
            const message = await saveGuest(changes, guest?.id);
            if (!dialog.current) return;
            dialog.current.close();
            onSaved(message);
        } catch (error) {
            if (!dialog.current || error.response?.status === 401) return;
            // SweetAlert2 must be visible above the native modal.
            dialog.current.close();
            await showError(guestError(error));
            dialog.current?.showModal();
        } finally {
            setSaving(false);
        }
    }

    return (
        <GuestDialog
            title={guest ? "Edit Guest" : "Add Guest"}
            onClose={onClose}
            saving={saving}
            dialogRef={dialog}
        >
            <form className="overflow-y-auto overscroll-contain" onSubmit={submit} noValidate>
                <fieldset disabled={saving} className="grid min-w-0 gap-4 p-5">
                    <FormInput
                        {...field("full_name")}
                        label="Full Name"
                        placeholder="Enter full name"
                        icon={User}
                        required
                    />
                    <FormInput
                        {...field("phone")}
                        label="Phone Number"
                        type="tel"
                        placeholder="+1 202 555 0100"
                        icon={Phone}
                        required
                    />
                    <FormInput
                        {...field("email")}
                        label="Email Address (optional)"
                        placeholder="guest@example.invalid"
                        icon={Mail}
                        inputMode="email"
                    />
                    {errors.form && (
                        <p role="alert" className="text-sm text-destructive">{errors.form}</p>
                    )}
                </fieldset>
                <footer className="flex flex-wrap justify-end gap-3 border-t px-5 py-4">
                    <Button
                        text="Cancel"
                        variant="secondary"
                        className="h-10 rounded-xl tracking-normal sm:text-sm"
                        disabled={saving}
                        onClick={onClose}
                    />
                    <Button
                        type="submit"
                        variant="primary"
                        text={guest ? "Save Changes" : "Save Guest"}
                        className="h-10 rounded-xl tracking-normal sm:text-sm"
                        loading={saving}
                    />
                </footer>
            </form>
        </GuestDialog>
    );
}
