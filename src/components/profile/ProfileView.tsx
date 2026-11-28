import { useState } from 'react';
import { Database, Dumbbell, RotateCcw, ShieldAlert, Trash2, User } from 'lucide-react';
import { seedExercisesFromApi } from '../../services/exerciseDbService';
import type { Profile } from '../../types';

interface ProfileViewProps {
  profile: Profile;
  onRemoveExcludedEquipment: (item: string) => void;
  onResetApp: () => void;
}

const TIER_LABELS: Record<Profile['equipment_tier'], string> = {
  none: 'Nada (suelo / pared)',
  portable: 'Material básico portátil',
  dumbbells: 'Mancuernas',
  bands: 'Gomas de resistencia',
  full_gym: 'Gimnasio completo',
};

export function ProfileView({
  profile,
  onRemoveExcludedEquipment,
  onResetApp,
}: ProfileViewProps) {
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    setSeedMessage(null);
    try {
      const items = await seedExercisesFromApi();
      setSeedMessage(
        items.length > 0
          ? `${items.length} ejercicios sincronizados desde ExerciseDB Open API.`
          : 'Catálogo local activo (sin respuesta de ExerciseDB ahora).'
      );
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5 pb-28">
      <div>
        <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8A94A6]">
          Configuración del Atleta
        </span>
        <h1 className="font-display text-2xl font-bold mt-0.5">Perfil y Material</h1>
      </div>

      {/* Athlete Card */}
      <div className="bg-[#0F131A] rounded-3xl p-5 ring-1 ring-white/[0.06] space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#C8FF00]/15 text-[#C8FF00] flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <div className="font-display text-lg font-bold">{profile.full_name}</div>
            <div className="text-xs text-[#8A94A6] font-mono-num">
              {profile.weight_kg} kg · {profile.height_cm} cm · {profile.training_days_per_week} días/sem
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="bg-[#07090D] rounded-2xl p-3">
            <div className="text-[10px] text-[#8A94A6] uppercase">Equipamiento</div>
            <div className="text-xs font-semibold text-white mt-1">
              {TIER_LABELS[profile.equipment_tier]}
            </div>
          </div>
          <div className="bg-[#07090D] rounded-2xl p-3">
            <div className="text-[10px] text-[#8A94A6] uppercase">Deporte</div>
            <div className="text-xs font-semibold text-[#C8FF00] mt-1 capitalize">
              {profile.sport}
            </div>
          </div>
        </div>
      </div>

      {/* Excluded Equipment Memory */}
      <div className="bg-[#0F131A] rounded-3xl p-5 ring-1 ring-white/[0.06] space-y-3">
        <div className="flex items-center gap-2">
          <Dumbbell className="w-4 h-4 text-[#C8FF00]" />
          <h2 className="text-sm font-bold">Material marcado como "No tengo"</h2>
        </div>

        {profile.excluded_equipment.length === 0 ? (
          <p className="text-xs text-[#8A94A6]">
            Aún no has excluido ningún material específico. Cuando pulses "No tengo este material" en un ejercicio, lo recordaremos aquí.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {profile.excluded_equipment.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onRemoveExcludedEquipment(item)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF4D4F]/12 text-[#FDA4AF] text-xs font-semibold"
              >
                <span className="capitalize">{item}</span>
                <Trash2 className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Injury notes */}
      {(profile.sensitive_zones.length > 0 || profile.injuries_notes) && (
        <div className="bg-[#0F131A] rounded-3xl p-5 ring-1 ring-white/[0.06] space-y-2">
          <div className="flex items-center gap-2 text-[#FF4D4F]">
            <ShieldAlert className="w-4 h-4" />
            <h2 className="text-sm font-bold text-white">Protección articular activa</h2>
          </div>
          {profile.sensitive_zones.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {profile.sensitive_zones.map((z) => (
                <span
                  key={z}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#FF4D4F]/15 text-[#FDA4AF]"
                >
                  {z}
                </span>
              ))}
            </div>
          )}
          {profile.injuries_notes && (
            <p className="text-xs text-[#A3AEBF] leading-relaxed">{profile.injuries_notes}</p>
          )}
        </div>
      )}

      {/* ExerciseDB Open API Sync */}
      <div className="bg-[#0F131A] rounded-3xl p-5 ring-1 ring-white/[0.06] space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="text-sm font-bold">Biblioteca ExerciseDB Open API</h2>
        </div>
        <p className="text-xs text-[#8A94A6] leading-relaxed">
          Precarga GIFs de pliometría, zancadas, sentadillas, sprint y core directamente desde <code className="text-[#38BDF8]">oss.exercisedb.dev</code>.
        </p>
        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedCatalog}
          className="w-full h-11 rounded-xl bg-[#161C26] text-xs font-semibold text-white hover:bg-[#1E2633] transition-colors"
        >
          {seeding ? 'Sincronizando ExerciseDB...' : 'Sincronizar biblioteca de ejercicios'}
        </button>
        {seedMessage && <p className="text-[11px] text-[#C8FF00]">{seedMessage}</p>}
      </div>

      {/* Reset Onboarding */}
      <button
        type="button"
        onClick={onResetApp}
        className="w-full h-12 rounded-2xl bg-white/[0.04] text-xs font-semibold text-[#FF8586] flex items-center justify-center gap-2"
      >
        <RotateCcw className="w-4 h-4" /> Repetir onboarding desde cero
      </button>
    </div>
  );
}
