import { useState } from "react";
import {
    BedDouble,
    CalendarDays,
    ClipboardCheck,
    Hotel,
    Lock,
    ShieldCheck,
    UserRound
} from "lucide-react";

import Button from "@/components/ui/Button";
import CardHeader from "@/components/ui/CardHeader";
import FormInput from "@/components/ui/FormInput";
import ModernCard from "@/components/ui/ModernCard";
import useAuth from "@/hooks/useAuth";
import { requestMessage } from "@/services/api";
import { showError, showSuccess, showWarning } from "@/lib/alerts";

function Login() {
    const [formData, setFormData] = useState({
        username: "",
        password: ""
    });

    const [touched, setTouched] = useState({});
    const [errors, setErrors] = useState({});
    const { login, isLoggingIn: isLoading } = useAuth();

    // Field validation
    const validateField = (name, value) => {
        switch (name) {
            case "username":
                if (!value.trim()) {
                    return "Username is required";
                }
                if (Array.from(value.trim()).length > 50) {
                    return "Username cannot exceed 50 characters";
                }
                return "";

            case "password":
                if (!value) {
                    return "Password is required";
                }
                if (new TextEncoder().encode(value).length > 72) {
                    return "Password exceeds 72 bytes";
                }
                return "";

            default:
                return "";
        }
    };

    // Form validation
    const validateForm = () => {
        const newErrors = {
            username: validateField("username", formData.username),
            password: validateField("password", formData.password)
        };

        setErrors(newErrors);
        return !Object.values(newErrors).some(Boolean);
    };

    // Handle input changes
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value
        }));

        if (touched[name]) {
            setErrors((prev) => ({
                ...prev,
                [name]: validateField(name, value)
            }));
        }
    };

    // Handle input blur
    const handleBlur = (field) => {
        setTouched((prev) => ({
            ...prev,
            [field]: true
        }));

        setErrors((prev) => ({
            ...prev,
            [field]: validateField(field, formData[field])
        }));
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        if (isLoading) return;

        setTouched({
            username: true,
            password: true
        });

        if (!validateForm()) return;

        try {
            const staff = await login(formData);
            if (staff) showSuccess(`Welcome, ${staff.full_name}!`);
        } catch (error) {
            const status = error.response?.status;
            const fields = error.response?.data?.errors;
            if (status === 400 && (fields?.username || fields?.password)) {
                setErrors({ username: fields.username, password: fields.password });
            } else if (status === 429) {
                showWarning(requestMessage(error));
            } else {
                const message = status === 401 ? "Invalid username or password."
                    : status >= 500 ? "Something went wrong. Please try again."
                    : requestMessage(error);
                showError({ title: "Login failed", message });
            }
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-200">

            <div className="min-h-screen grid grid-cols-1 lg:grid-cols-4 gap-0 p-4 sm:p-5">

                {/* Left Section */}
                <div className="lg:col-span-2 hidden lg:flex">

                    <div className="relative w-full min-h-full rounded-3xl overflow-hidden shadow-2xl">

                        {/* Hotel Image */}
                        <img
                            src="/images/hotel-login.jpg"
                            alt="Modern hotel exterior"
                            className="absolute inset-0 w-full h-full object-cover"
                            loading="eager"
                            decoding="async"
                        />

                        {/* Image Overlay */}
                        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-900/30 to-slate-950/90" />

                        {/* Brand */}
                        <div className="absolute top-6 left-6 flex items-center gap-3 text-white">

                            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                                <Hotel size={26} />
                            </div>

                            <div>
                                <p className="text-xl font-bold">
                                    Hotel Management
                                </p>

                                <p className="text-sm text-white/70">
                                    Reservation System
                                </p>
                            </div>

                        </div>

                        {/* Bottom Content */}
                        <div className="absolute bottom-8 left-0 right-0 px-6 xl:px-8 text-white">

                            <h2 className="text-3xl xl:text-4xl font-bold leading-tight">
                                Seamless Hotel Operations
                            </h2>

                            <p className="text-white/80 mt-3 text-base xl:text-lg leading-relaxed">
                                Manage reservations, guest arrivals,
                                departures and room availability
                                from one centralized platform.
                            </p>

                            {/* Feature Icons */}
                            <div className="flex items-center gap-3 mt-4">

                                <div className="flex -space-x-2">

                                    <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/50 flex items-center justify-center">
                                        <BedDouble size={18} />
                                    </div>

                                    <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/50 flex items-center justify-center">
                                        <CalendarDays size={18} />
                                    </div>

                                    <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/50 flex items-center justify-center">
                                        <ClipboardCheck size={18} />
                                    </div>

                                    <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/50 flex items-center justify-center">
                                        <ShieldCheck size={18} />
                                    </div>

                                </div>

                                <span className="text-sm text-white/80">
                                    Hotel Staff Portal
                                </span>

                            </div>

                        </div>

                    </div>

                </div>

                {/* Right Section */}
                <div className="lg:col-span-2 flex items-start lg:items-center justify-center py-4 lg:py-0">
                    <ModernCard
                        className="w-full max-w-lg"
                        padding="medium"
                        hover={false}
                        glow={true}
                    >
                        {/* Mobile-only Brand */}
                        <div className="lg:hidden flex items-center justify-center gap-2 mb-5">
                            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                                <Hotel size={20} />
                            </div>
                            <div className="text-left">
                                <p className="text-base font-bold text-slate-800">Hotel Management</p>
                                <p className="text-xs text-slate-500">Reservation System</p>
                            </div>
                        </div>

                        {/* Card Header */}
                        <CardHeader
                            title="Welcome Back"
                            subtitle="Sign in to your staff account"
                            decorativeLine={true}
                        />

                        {/* Login Form */}
                        <form onSubmit={handleLogin} noValidate>
                            <div className="grid grid-cols-1 gap-0 mt-6">
                                <FormInput
                                    icon={UserRound}
                                    label="Username"
                                    name="username"
                                    type="text"
                                    placeholder="Enter your username"
                                    required
                                    autoComplete="username"
                                    disabled={isLoading}
                                    value={formData.username}
                                    onChange={handleChange}
                                    onBlur={() => handleBlur("username")}
                                    error={touched.username ? errors.username : ""}
                                />
                                <FormInput
                                    icon={Lock}
                                    label="Password"
                                    name="password"
                                    type="password"
                                    placeholder="Enter your password"
                                    required
                                    autoComplete="current-password"
                                    disabled={isLoading}
                                    value={formData.password}
                                    onChange={handleChange}
                                    onBlur={() => handleBlur("password")}
                                    error={touched.password ? errors.password : ""}
                                />
                            </div>

                            {/* Sign In Button */}
                            <Button
                                variant="primary"
                                text="Sign In"
                                fullWidth={true}
                                type="submit"
                                rounded="full"
                                loading={isLoading}
                                disabled={isLoading}
                                className="mt-6"
                            />
                        </form>

                        {/* Divider */}
                        <div className="border-t border-slate-200 mt-6" />

                        {/* Authorized Access Notice */}
                        <div className="flex items-center justify-center gap-2 mt-5 text-slate-600">
                            <ShieldCheck size={16} className="shrink-0" />
                            <p className="text-xs sm:text-sm">Authorized hotel staff only</p>
                        </div>
                        <p className="text-center text-xs text-slate-500 mt-2">
                            Contact hotel management for account assistance.
                        </p>
                    </ModernCard>
                </div>

            </div>

        </div>
    );
}

export default Login;
