import { useRef, useState } from "react";
import { Flag, Hash, IdCard, Loader2, Mail, MapPin, Phone, User } from "lucide-react";

import Button from "@/components/ui/Button";
import FormCombobox from "@/components/ui/FormCombobox";
import FormInput from "@/components/ui/FormInput";
import { showConfirmation, showError } from "@/lib/alerts";
import { apiError } from "@/services/api";
import { getGuest, saveGuest } from "@/services/guests.service";
import GuestDialog from "./GuestDialog";
import GuestError from "./GuestError";
import { identityOptions, nationalityOptions } from "./guestOptions";
import useData from "@/hooks/useData";

const placeholders = {
    nic: "123456789V or 199012345678",
    passport: "Enter passport number"
};

function initialValues(guest) {
    return {
        full_name: guest?.full_name ?? "",
        phone: guest?.phone ?? "",
        email: guest?.email ?? "",
        identity_type: guest?.identity_type ?? "",
        identity_number: guest?.identity_number ?? "",
        nationality: guest?.nationality ?? "",
        address: guest?.address ?? ""
    };
}

function validate(guest) {
    const { full_name, phone, email, identity_type, identity_number, nationality } = guest;
    const errors = {};

    if (!full_name || Array.from(full_name).length > 100) {
        errors.full_name = "Enter a full name of up to 100 characters.";
    }
    if (!phone || phone.length > 20 || !/^\+?[\d ().-]*\d[\d ().-]*$/.test(phone)) {
        errors.phone = "Enter a phone number of up to 20 characters.";
    }
    if (email && (Array.from(email).length > 255 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))) {
        errors.email = "Enter a valid email address of up to 255 characters.";
    }
    if (!["nic", "passport"].includes(identity_type)) {
        errors.identity_type = "Select NIC or Passport.";
    }
    if (!identity_number || Array.from(identity_number).length > 50) {
        errors.identity_number = "Enter an identity number of up to 50 characters.";
    } else if (identity_type === "nic" && !/^(?:\d{9}[VX]|\d{12})$/i.test(identity_number)) {
        errors.identity_number = "Enter 9 digits followed by V or X, or 12 digits.";
    } else if (identity_type === "passport" && !/^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(identity_number)) {
        errors.identity_number = "Use letters or digits, optionally separated by spaces or hyphens.";
    }
    if (nationality && Array.from(nationality).length > 100) {
        errors.nationality = "Nationality must contain at most 100 characters.";
    }

    return errors;
}

function EditDetails({ id, ...props }) {
    const { data, error, refresh } = useData(getGuest, id);

    if (error) return <GuestError message={error} retry={refresh} />;
    if (!data) {
        return (
            <p role="status" className="flex items-center justify-center gap-2 p-8 text-sm">
                <Loader2 size={18} className="motion-safe:animate-spin" />
                Loading guest details…
            </p>
        );
    }

    return <GuestForm {...props} guest={data.guest} />;
}

function GuestForm({ guest, dialog, saving, setSaving, onClose, onSaved }) {
    const [values, setValues] = useState(() => initialValues(guest));
    const [errors, setErrors] = useState({});
    const nationality = guest?.nationality;
    const options = nationality && !nationalityOptions.some(item => item.value === nationality)
        ? [{ label: nationality, value: nationality }, ...nationalityOptions]
        : nationalityOptions;

    function field(name) {
        return {
            name,
            value: values[name],
            error: errors[name],
            disabled: saving,
            className: "mb-0 min-w-0",
            labelClassName: "gap-2 [&_svg]:text-muted-foreground",
            inputClassName: "h-10 rounded-xl",
            onChange: event => {
                const { value } = event.target;
                setValues(previous => ({ ...previous, [name]: value }));
                setErrors(previous => {
                    const next = { ...previous, [name]: "", form: "" };
                    if (name === "identity_type") next.identity_number = "";
                    return next;
                });
            }
        };
    }

    async function persist(changes) {
        try {
            return await saveGuest(changes, guest);
        } catch (error) {
            if (error.response?.data?.code !== "POSSIBLE_DUPLICATE_IDENTITY") throw error;
            if (!dialog.current) return;

            dialog.current.close();
            const confirmed = await showConfirmation({
                title: "Possible duplicate guest",
                message: "Another guest has matching document details. Save this record anyway?",
                confirmButtonText: "Save anyway",
                cancelButtonText: "Review details"
            });
            if (!dialog.current) return;
            dialog.current.showModal();
            if (confirmed) return saveGuest(changes, guest, true);
        }
    }

    async function submit(event) {
        event.preventDefault();
        if (saving) return;

        const changes = {
            full_name: values.full_name.trim(),
            phone: values.phone.trim(),
            email: values.email.trim() || null,
            identity_type: values.identity_type,
            identity_number: values.identity_number.trim(),
            nationality: values.nationality.trim() || null,
            address: values.address === guest?.address ? guest.address : values.address.trim() || null
        };
        const validation = validate(changes);
        if (changes.address && changes.address !== guest?.address && Array.from(changes.address).length > 500) {
            validation.address = "Address must contain at most 500 characters.";
        }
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
            const message = await persist(changes);
            if (!message || !dialog.current) return;
            dialog.current.close();
            onSaved(message);
        } catch (error) {
            if (!dialog.current || error.response?.status === 401) return;
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
                return;
            }
            dialog.current.close();
            await showError(apiError(error));
            dialog.current?.showModal();
        } finally {
            setSaving(false);
        }
    }

    return (
        <form className="flex min-h-0 flex-col" onSubmit={submit} noValidate>
            <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain p-5">
                <section className="grid min-w-0 gap-4 sm:grid-cols-2">
                    <h3 className="font-semibold sm:col-span-2">Personal Information</h3>
                    <div className="min-w-0 sm:col-span-2">
                        <FormInput
                            {...field("full_name")}
                            label="Full Name"
                            placeholder="Enter full name"
                            icon={User}
                            required
                        />
                    </div>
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
                        type="email"
                        placeholder="guest@example.invalid"
                        icon={Mail}
                    />
                </section>

                <section className="grid min-w-0 items-start gap-4 border-t pt-5 sm:grid-cols-2">
                    <h3 className="font-semibold sm:col-span-2">Identity Information</h3>
                    <FormCombobox
                        {...field("identity_type")}
                        label="Identity Type"
                        icon={IdCard}
                        options={identityOptions}
                        placeholder="Select identity type"
                        searchable={false}
                        clearable={false}
                        inlineOptions
                        required
                    />
                    <FormInput
                        {...field("identity_number")}
                        label="Identity Number"
                        icon={Hash}
                        placeholder={placeholders[values.identity_type] ?? "Enter identity number"}
                        autoComplete="off"
                        required
                    />
                    <div className="min-w-0 sm:col-span-2">
                        <FormCombobox
                            {...field("nationality")}
                            label="Nationality (optional)"
                            icon={Flag}
                            options={options}
                            placeholder="Search nationalities"
                            inlineOptions
                        />
                    </div>
                    <label className="block text-sm font-medium sm:col-span-2">
                        <span className="flex items-center gap-2">
                            <MapPin size={16} className="text-muted-foreground" aria-hidden="true" />
                            Address (optional)
                        </span>
                        <textarea
                            name="address"
                            aria-invalid={Boolean(errors.address)}
                            rows={3}
                            value={values.address}
                            onChange={field("address").onChange}
                            disabled={saving}
                            placeholder="Enter address"
                            className="mt-2 block w-full resize-y rounded-xl border border-input
                                bg-card p-3 font-normal focus:ring-2 focus:ring-purple-100"
                        />
                        {errors.address && (
                            <span role="alert" className="text-sm text-destructive">{errors.address}</span>
                        )}
                    </label>
                </section>
                {errors.form && (
                    <p role="alert" className="text-sm text-destructive">{errors.form}</p>
                )}
            </div>
            <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t px-5 py-4">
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
                    text={guest ? "Save Changes" : "Register Guest"}
                    className="h-10 rounded-xl tracking-normal sm:text-sm"
                    loading={saving}
                />
            </footer>
        </form>
    );
}

export default function GuestEditor({ guest, onClose, onSaved }) {
    const dialog = useRef(null);
    const [saving, setSaving] = useState(false);
    const formProps = { dialog, saving, setSaving, onClose, onSaved };

    return (
        <GuestDialog
            title={guest ? "Edit Guest" : "Register New Guest"}
            subtitle={guest
                ? "Update guest information and identity details."
                : "Enter guest information and identity details."}
            onClose={onClose}
            saving={saving}
            dialogRef={dialog}
        >
            {guest ? <EditDetails id={guest.id} {...formProps} /> : <GuestForm {...formProps} />}
        </GuestDialog>
    );
}
