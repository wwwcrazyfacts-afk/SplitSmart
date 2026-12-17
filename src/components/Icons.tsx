import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Divide,
  Download,
  Eye,
  EyeOff,
  Globe,
  Info,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Paperclip,
  Pencil,
  Percent,
  PieChart,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';

export interface IconProps {
  className?: string;
}

export function IconPlus({ className = 'w-4 h-4' }: IconProps) {
  return <Plus className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconClose({ className = 'w-4 h-4' }: IconProps) {
  return <X className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconSearch({ className = 'w-4 h-4' }: IconProps) {
  return <Search className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconEdit({ className = 'w-4 h-4' }: IconProps) {
  return <Pencil className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconTrash({ className = 'w-4 h-4' }: IconProps) {
  return <Trash2 className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconEye({ className = 'w-4 h-4' }: IconProps) {
  return <Eye className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconEyeOff({ className = 'w-4 h-4' }: IconProps) {
  return <EyeOff className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconDownload({ className = 'w-4 h-4' }: IconProps) {
  return <Download className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconPaperclip({ className = 'w-4 h-4' }: IconProps) {
  return <Paperclip className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconRotateCcw({ className = 'w-4 h-4' }: IconProps) {
  return <RotateCcw className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconMenu({ className = 'w-4 h-4' }: IconProps) {
  return <Menu className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconArrowLeft({ className = 'w-4 h-4' }: IconProps) {
  return <ArrowLeft className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconArrowRight({ className = 'w-4 h-4' }: IconProps) {
  return <ArrowRight className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconLogOut({ className = 'w-4 h-4' }: IconProps) {
  return <LogOut className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconUsers({ className = 'w-4 h-4' }: IconProps) {
  return <Users className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconUserPlus({ className = 'w-4 h-4' }: IconProps) {
  return <UserPlus className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconUserMinus({ className = 'w-4 h-4' }: IconProps) {
  return <UserMinus className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconDashboard({ className = 'w-4 h-4' }: IconProps) {
  return <LayoutDashboard className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconReceipt({ className = 'w-4 h-4' }: IconProps) {
  return <Receipt className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconSettlements({ className = 'w-4 h-4' }: IconProps) {
  return <ArrowLeftRight className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconBudgets({ className = 'w-4 h-4' }: IconProps) {
  return <PieChart className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconReports({ className = 'w-4 h-4' }: IconProps) {
  return <BarChart3 className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconSettings({ className = 'w-4 h-4' }: IconProps) {
  return <Settings className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconAlert({ className = 'w-4 h-4' }: IconProps) {
  return <AlertTriangle className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconInfo({ className = 'w-4 h-4' }: IconProps) {
  return <Info className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconSave({ className = 'w-4 h-4' }: IconProps) {
  return <Save className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconRefresh({ className = 'w-4 h-4' }: IconProps) {
  return <RefreshCw className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconMail({ className = 'w-4 h-4' }: IconProps) {
  return <Mail className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconCheckCircle({ className = 'w-4 h-4' }: IconProps) {
  return <CheckCircle2 className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconBell({ className = 'w-4 h-4' }: IconProps) {
  return <Bell className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconCalendar({ className = 'w-4 h-4' }: IconProps) {
  return <Calendar className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconCheck({ className = 'w-4 h-4' }: IconProps) {
  return <Check className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconShield({ className = 'w-4 h-4' }: IconProps) {
  return <ShieldCheck className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconDivide({ className = 'w-4 h-4' }: IconProps) {
  return <Divide className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconPercent({ className = 'w-4 h-4' }: IconProps) {
  return <Percent className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconSliders({ className = 'w-4 h-4' }: IconProps) {
  return <SlidersHorizontal className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconGlobe({ className = 'w-4 h-4' }: IconProps) {
  return <Globe className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconWallet({ className = 'w-4 h-4' }: IconProps) {
  return <Wallet className={className} strokeWidth={1.75} aria-hidden="true" />;
}

export function IconLinkedIn({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

export function IconInstagram({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}
