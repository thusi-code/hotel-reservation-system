import { useEffect, useRef, useState } from "react";

import { createPortal } from "react-dom";
import { Banknote, CircleCheck, FileText, Hash, Layers, Users, X } from "lucide-react";

import Button from "@/components/ui/Button";
import CardHeader from "@/components/ui/CardHeader";
import FormCombobox from "@/components/ui/FormCombobox";
import FormInput from "@/components/ui/FormInput";
import { showError } from "@/lib/alerts";
import { apiError } from "@/services/api";
import { saveRoom, saveRoomType } from "@/services/rooms.service";

function initialValues(record, isType) {
    if (isType) {
        return { name: record?.name ?? "", description: record?.description ?? "" };
    }

    return {
        room_number: record?.room_number ?? "",
        room_type_id: record?.room_type_id ?? "",
        capacity: String(record?.capacity ?? ""),
        nightly_rate: String(record?.nightly_rate ?? ""),
        is_active: record?.is_active ?? true
    };
}

function validate(values, isType) {
    const errors = {};

    if (isType) {
        if (!values.name.trim() || Array.from(values.name.trim()).length > 50) {
            errors.name = "Enter a name of up to 50 characters.";
        }
        return errors;
    }

    if (!values.room_number.trim() || Array.from(values.room_number.trim()).length > 10) {
        errors.room_number = "Enter a room number of up to 10 characters.";
    }
    if (!values.room_type_id) errors.room_type_id = "Select a room type.";
    if (!/^\d+$/.test(values.capacity) || +values.capacity < 1 || +values.capacity > 2147483647) {
        errors.capacity = "Enter a whole number from 1 to 2147483647.";
    }
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(values.nightly_rate) || +values.nightly_rate <= 0) {
        errors.nightly_rate = "Enter 0.01 to 99999999.99 with up to two decimal places.";
    }

    return errors;
}

function payload(values, isType) {
    if (isType) {
        return { name: values.name.trim(), description: values.description.trim() || null };
    }

    return {
        ...values,
        room_number: values.room_number.trim(),
        capacity: Number(values.capacity),
        room_type_id: Number(values.room_type_id)
    };
}

export default function RoomEditor({ record, isType, options, onClose, onSaved, confirmStatus }) {
    const dialog = useRef(null);
    const [values, setValues] = useState(() => initialValues(record, isType));
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const title = (record ? "Edit " : "Add ") + (isType ? "Room Type" : "Room");

    useEffect(() => {
        const element = dialog.current;
        const root = document.documentElement;
        const previousOverflow = root.style.overflow;
        const trigger = document.activeElement;

        root.style.overflow = "hidden";
        element.showModal();

        return () => {
            element.close();
            root.style.overflow = previousOverflow;
            trigger?.focus({ preventScroll: true });
        };
    }, []);

    function change({ target }) {
        const { name, value, checked, type } = target;
        setValues(previous => ({ ...previous, [name]: type === "checkbox" ? checked : value }));
        setErrors(previous => ({ ...previous, [name]: "", form: "" }));
    }

    function field(name) {
        return {
            name,
            value: values[name],
            onChange: change,
            error: errors[name],
            className: "mb-0 min-w-0",
            labelClassName: "gap-2 [&_svg]:text-muted-foreground",
            inputClassName: "h-10 rounded-xl"
        };
    }

    async function submit(event) {
        event.preventDefault();
        if (saving) return;

        const validation = validate(values, isType);
        setErrors(validation);
        if (Object.keys(validation).length) return;

        const changes = payload(values, isType);
        if (record) {
            const original = payload(initialValues(record, isType), isType);
            for (const key of Object.keys(changes)) {
                if (changes[key] === original[key]) delete changes[key];
            }
            if (!Object.keys(changes).length) {
                setErrors({ form: "Change at least one field before saving." });
                return;
            }
        }

        setSaving(true);
        try {
            if (record && "is_active" in changes) {
                // SweetAlert2 renders outside the native dialog's top layer.
                dialog.current.close();
                const confirmed = await confirmStatus(record);
                if (!dialog.current) return;
                dialog.current.showModal();
                if (!confirmed) return;
            }

            const save = isType ? saveRoomType : saveRoom;
            const message = await save(changes, record?.id);
            dialog.current?.close();
            onSaved(message);
        } catch (error) {
            if (!dialog.current || error.response?.status === 401) return;

            const message = apiError(error);
            if ([400, 409].includes(error.response?.status)) {
                setErrors({ form: message });
            } else {
                dialog.current.close();
                await showError(message);
                dialog.current?.showModal();
            }
        } finally {
            setSaving(false);
        }
    }

    const submitLabel = record ? "Save Changes" : isType ? "Create Room Type" : "Create Room";
    const description = isType
        ? "Give this room type a name and an optional description."
        : "Set the room details, nightly rate and booking status.";

    return createPortal(
        <dialog
            ref={dialog}
            aria-label={title}
            className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden
                bg-transparent p-4 text-foreground open:grid open:place-items-center backdrop:bg-slate-950/45"
            onCancel={event => {
                event.preventDefault();
                if (!saving) onClose();
            }}
        >
            <form
                className={`flex max-h-[calc(100dvh-2rem)] w-full min-w-0 flex-col overflow-y-auto
                    rounded-2xl bg-card shadow-xl ${isType ? "max-w-[468px]" : "max-w-[608px]"}`}
                onSubmit={submit}
                noValidate
            >
                <header className="flex shrink-0 items-start justify-between gap-3 border-b p-5">
                    <CardHeader
                        title={title}
                        subtitle={description}
                        align="left"
                        gradient={false}
                        className="space-y-1"
                        titleClassName="text-xl md:text-xl lg:text-xl font-semibold tracking-normal"
                        subtitleClassName="normal-case tracking-normal font-normal"
                    />
                    <Button
                        aria-label="Close"
                        variant="ghost"
                        size="small"
                        className="size-8 shrink-0 p-0 sm:p-0"
                        disabled={saving}
                        onClick={onClose}
                        iconLeft={<X size={18} />}
                    />
                </header>

                <div className="min-h-32 overflow-y-auto overscroll-contain p-5">
                    <fieldset
                        disabled={saving}
                        className={`grid min-w-0 items-start gap-4 ${isType ? "" : "sm:grid-cols-2"}`}
                    >
                        {isType ? (
                            <>
                                <FormInput
                                    label="Room Type Name"
                                    icon={Layers}
                                    {...field("name")}
                                    required
                                />
                                <label className="block text-sm font-medium">
                                    <span className="flex items-center gap-2">
                                        <FileText
                                            size={16}
                                            className="text-muted-foreground"
                                            aria-hidden="true"
                                        />
                                        Description (optional)
                                    </span>
                                    <textarea
                                        name="description"
                                        rows={3}
                                        value={values.description}
                                        onChange={change}
                                        className="mt-2 block w-full rounded-xl border border-input
                                            p-3 font-normal focus:ring-2 focus:ring-blue-100"
                                    />
                                </label>
                            </>
                        ) : (
                            <>
                                <FormInput
                                    label="Room Number"
                                    icon={Hash}
                                    {...field("room_number")}
                                    required
                                />
                                <FormCombobox
                                    label="Room Type"
                                    icon={Layers}
                                    options={options}
                                    {...field("room_type_id")}
                                    inlineOptions
                                    disabled={saving}
                                    required
                                />
                                <FormInput
                                    label="Capacity"
                                    icon={Users}
                                    inputMode="numeric"
                                    {...field("capacity")}
                                    required
                                />
                                <FormInput
                                    label="Nightly Rate"
                                    icon={Banknote}
                                    inputMode="decimal"
                                    {...field("nightly_rate")}
                                    required
                                />
                                <label className="flex items-center justify-between gap-4 rounded-xl
                                    bg-muted/70 p-4 text-sm sm:col-span-2">
                                    <span>
                                        <span className="flex items-center gap-2 font-medium">
                                            <CircleCheck
                                                size={16}
                                                className="text-muted-foreground"
                                                aria-hidden="true"
                                            />
                                            Active Status
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            Only active rooms can receive new bookings.
                                        </span>
                                    </span>
                                    <input
                                        name="is_active"
                                        type="checkbox"
                                        role="switch"
                                        checked={values.is_active}
                                        onChange={change}
                                        className="h-6 w-11 shrink-0 cursor-pointer appearance-none
                                            rounded-full bg-slate-300 p-1 checked:bg-indigo-600
                                            before:block before:size-4 before:rounded-full before:bg-white
                                            before:transition-transform checked:before:translate-x-5
                                            focus-visible:ring-2 focus-visible:ring-indigo-500
                                            focus-visible:ring-offset-2"
                                    />
                                </label>
                            </>
                        )}
                    </fieldset>
                    {errors.form && (
                        <p role="alert" className="mt-4 text-sm text-destructive">{errors.form}</p>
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
                        text={submitLabel}
                        className="h-10 rounded-xl tracking-normal sm:text-sm"
                        loading={saving}
                    />
                </footer>
            </form>
        </dialog>,
        document.body
    );
}
