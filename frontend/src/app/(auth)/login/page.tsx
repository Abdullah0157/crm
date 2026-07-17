"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Users,
  BarChart3,
  Phone,
  FileText,
  CheckCircle2,
  Target,
  Bell,
  Globe,
  UserPlus,
  Send,
  Building2,
  Cpu,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  rememberMe: z.boolean().optional(),
});
type FormData = z.infer<typeof schema>;

const crmFeatures = [
  { icon: Users, label: "Manage Leads & Prospects" },
  { icon: BarChart3, label: "Revenue & Performance Reports" },
  { icon: Phone, label: "Manage Client Contacts" },
  { icon: FileText, label: "Access Business Insights" },
  { icon: CheckCircle2, label: "Track Sales Pipelines" },
  { icon: Target, label: "Monitor Deal Progress" },
  { icon: Bell, label: "Follow-ups & Reminders" },
  { icon: Globe, label: "Collaborate Across Teams" },
];

const todayUpdates = [
  { icon: UserPlus, label: "New lead assigned to the sales team" },
  { icon: Send, label: "Client proposal submitted successfully" },
  { icon: Bell, label: "Follow-up reminders are due today" },
  { icon: BarChart3, label: "Monthly sales report is ready for review" },
];

const stats = [
  { icon: Building2, value: "2014", label: "ESTABLISHED" },
  { icon: Cpu, value: "IT & BPO", label: "SOLUTIONS" },
  { icon: Globe, value: "Global", label: "CLIENT BASE" },
  { icon: TrendingUp, value: "7+ Yrs", label: "EXCELLENCE" },
];

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="w-1 h-4 bg-blue-500 rounded-sm" />
      <h3 className="text-xs font-semibold tracking-widest text-white/90 uppercase">
        {children}
      </h3>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email, password: data.password }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Invalid credentials");
      }
      const { token, user } = await res.json();
      setAuth(token, user);
      toast.success(`Welcome back, ${user.fullName.split(" ")[0]}`);
      router.push("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login failed");
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* ── Left Panel: Branding + Content ── */}
      <div className="relative lg:w-[62%] xl:w-[65%] min-h-[60vh] lg:min-h-screen overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900">
        {/* Background image layer */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/login-bg.png')" }}
        />
        {/* Dark overlay for text contrast */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/85 via-blue-950/75 to-slate-950/90" />

        {/* Subtle grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }}
        />

        <div className="relative flex flex-col justify-between h-full min-h-[60vh] lg:min-h-screen p-6 sm:p-10 lg:p-14 text-white">
          {/* Header — logo + brand */}
          <div className="flex items-start gap-4 mb-6 lg:mb-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Elite Techlogix"
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs tracking-[0.25em] text-white/60 mb-1">CRM PORTAL</p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-none">
                ELITE TECHLOGIX
              </h1>
              <p className="text-[11px] sm:text-xs text-white mt-2 max-w-md">
                Empowering Businesses Through Technology, Innovation &amp; Digital Excellence
              </p>
            </div>
          </div>

          {/* Middle content */}
          <div className="flex-1 space-y-6 lg:space-y-8">
            {/* About Us */}
            <div>
              <SectionHeading>About Us</SectionHeading>
              <p className="text-sm sm:text-[13px] leading-relaxed text-white/75 max-w-2xl">
                At Elite Techlogix, we empower businesses through technology, innovation, and digital
                excellence. Since 2014, we have delivered reliable IT, marketing, and outsourcing
                solutions to clients worldwide. Our culture is built on teamwork, continuous learning,
                integrity, and performance. We help our clients build successful businesses through
                smart CRM solutions.
              </p>
            </div>

            {/* CRM System */}
            <div>
              <SectionHeading>Customer Relationship Management System</SectionHeading>
              <p className="text-sm text-white/70 mb-3">
                Welcome to the Elite Techlogix CRM Portal. This platform enables your sales team to:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 max-w-2xl">
                {crmFeatures.map((f) => (
                  <div key={f.label} className="flex items-center gap-2.5 text-[13px] text-white/85">
                    <f.icon className="w-3.5 h-3.5 text-blue-400 shrink-0" strokeWidth={2} />
                    <span>{f.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Today's Updates */}
            <div>
              <SectionHeading>Today&apos;s Updates</SectionHeading>
              <div className="space-y-2 max-w-2xl">
                {todayUpdates.map((u) => (
                  <div key={u.label} className="flex items-center gap-2.5 text-[13px] text-white/85">
                    <u.icon className="w-3.5 h-3.5 text-blue-400 shrink-0" strokeWidth={2} />
                    <span>{u.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom stats */}
          <div className="mt-8 lg:mt-10 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col items-center text-center gap-1.5">
                <s.icon className="w-5 h-5 text-white/70" strokeWidth={1.8} />
                <div className="text-sm sm:text-base font-bold text-white">{s.value}</div>
                <div className="text-[9px] sm:text-[10px] tracking-widest text-white/50 uppercase">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right Panel: Login Form ── */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 lg:p-12 bg-slate-50">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/60 p-6 sm:p-8 border border-slate-100">
            <div className="mb-6">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Welcome Back!
              </h2>
              <p className="text-sm text-slate-500 mt-1">Sign in to continue to CRM</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-xs font-semibold text-slate-700 tracking-wide">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@elitetechlogix.com"
                    autoComplete="email"
                    className="h-11 pl-10 rounded-full border-slate-200 focus-visible:ring-indigo-500"
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-destructive text-xs">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="text-xs font-semibold text-slate-700 tracking-wide">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="h-11 pl-10 pr-10 rounded-full border-slate-200 focus-visible:ring-indigo-500"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-destructive text-xs">{errors.password.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    {...register("rememberMe")}
                  />
                  Remember Me
                </label>
                <button
                  type="button"
                  onClick={() => toast.info("Please contact your administrator to reset your password")}
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Forgot Password?
                </button>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm mt-2 transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Login"
                )}
              </Button>
            </form>
          </div>

          {/* Footer */}
          <div className="text-center text-xs text-slate-400 mt-6 space-y-1">
            <p>
              CRM Version 1.0 <span className="mx-1">•</span> Powered by Elite Techlogix
            </p>
            <p>© {new Date().getFullYear()} Elite Techlogix. All rights reserved.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
