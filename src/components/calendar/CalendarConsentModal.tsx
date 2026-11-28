import { Calendar, CheckCircle2, ShieldCheck, X } from 'lucide-react';

interface CalendarConsentModalProps {
  open: boolean;
  onApprove: () => void;
  onDismiss: () => void;
}

export function CalendarConsentModal({ open, onApprove, onDismiss }: CalendarConsentModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-[#0F131A] rounded-3xl p-6 ring-1 ring-white/10 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="w-9 h-9 rounded-xl bg-white/5 text-[#8A94A6] flex items-center justify-center"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-xl font-bold text-white">
            Sincronizar tu semana con Google Calendar
          </h3>
          <p className="text-xs text-[#A3AEBF] leading-relaxed">
            Solo te pediremos confirmación esta vez. Una vez aprobada, ExplodeLab mantendrá tu microciclo siempre adaptado a tu vida real.
          </p>
        </div>

        <div className="space-y-2.5 bg-[#07090D] rounded-2xl p-4">
          <div className="flex items-start gap-2.5 text-xs text-[#D0D7E2]">
            <CheckCircle2 className="w-4 h-4 text-[#C8FF00] shrink-0 mt-0.5" />
            <span>
              Detecta huecos libres y palabras clave como <strong>Partido</strong>, <strong>Entreno</strong> o <strong>Torneo</strong> para bajar la carga de piernas el día previo.
            </span>
          </div>
          <div className="flex items-start gap-2.5 text-xs text-[#D0D7E2]">
            <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
            <span>
              <strong>Nunca modifica tus eventos personales.</strong> Solo crea y reajusta los entrenos propios de ExplodeLab mediante su <code className="text-[#C8FF00]">google_event_id</code>.
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={onApprove}
            className="w-full h-13 rounded-2xl bg-[#C8FF00] text-[#07090D] font-bold text-sm active:scale-[0.98] transition-transform"
          >
            Autorizar y escribir mi primera semana
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full h-11 rounded-2xl bg-white/[0.04] text-[#8A94A6] text-xs font-medium"
          >
            Ahora no
          </button>
        </div>
      </div>
    </div>
  );
}
