import React, { useState, useEffect } from 'react';
import { supabaseFetch } from '../lib/supabaseAdmin';
import { useAdminAuth } from '../context/AdminAuthContext';

export default function ModeSwitcher() {
  const { admin } = useAdminAuth();
  const [currentMode, setCurrentMode] = useState('COURSIER');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  // ✅ Sécurité : Seul le super_admin peut modifier le mode
  const isSuperAdmin = admin?.role === 'super_admin';

  // Charger le mode actuel au démarrage
  useEffect(() => {
    const fetchMode = async () => {
      try {
        const data = await supabaseFetch('parametres?cle=eq.mode_approvisionnement');
        if (data && data.length > 0) {
          setCurrentMode(data[0].valeur);
        }
      } catch (err) {
        console.error('Erreur chargement mode:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMode();
  }, []);

  // Changer le mode
  const handleSwitch = async (newMode) => {
    if (!isSuperAdmin) {
      alert("⛔ Seul le Super-Admin peut modifier ce paramètre.");
      return;
    }

    if (newMode === currentMode) return;

    const confirmMessage = newMode === 'ENTREPOT'
      ? "⚠️ ATTENTION : En passant en mode ENTREPÔT, l'espace Coursier sera fermé. Les commandes seront préparées en interne. Confirmez-vous ?"
      : "En repassant en mode COURSIER, les commandes passeront par le marché. Confirmez-vous ?";

    if (!window.confirm(confirmMessage)) return;

    setUpdating(true);
    try {
      // 1. Mettre à jour dans la base de données
      await supabaseFetch(`parametres?cle=eq.mode_approvisionnement`, {
        method: 'PATCH',
        headers: { 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          valeur: newMode,
          updated_at: new Date().toISOString()
        })
      });

      // 2. Log de sécurité (Audit)
      await supabaseFetch('admin_logs', {
        method: 'POST',
        headers: { 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          admin_email: admin.email,
          action: 'CHANGEMENT_MODE',
          details: `Passage en mode ${newMode}`,
        })
      });

      setCurrentMode(newMode);
      alert(`✅ Mode changé avec succès : ${newMode}`);
    } catch (err) {
      console.error(err);
      alert("❌ Erreur lors du changement de mode.");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="text-sm text-gray-500">Chargement du mode...</div>;

  return (
    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-gray-800">⚙️ Mode d'approvisionnement</h3>
          <p className="text-xs text-gray-500 mt-1">
            Détermine comment les commandes sont préparées.
          </p>
        </div>

        <div className="flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => handleSwitch('COURSIER')}
            disabled={updating || currentMode === 'COURSIER'}
            className={`px-4 py-2 rounded-md text-sm font-bold transition ${
              currentMode === 'COURSIER'
                ? 'bg-white text-[#2196F3] shadow'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            🏃 Coursier
          </button>
          <button
            onClick={() => handleSwitch('ENTREPOT')}
            disabled={updating || currentMode === 'ENTREPOT'}
            className={`px-4 py-2 rounded-md text-sm font-bold transition ${
              currentMode === 'ENTREPOT'
                ? 'bg-white text-[#FF8C42] shadow'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            🏪 Entrepôt
          </button>
        </div>
      </div>
      
      {!isSuperAdmin && (
        <p className="text-xs text-red-500 mt-3 font-semibold">
          🔒 Lecture seule (Réservé au Super-Admin)
        </p>
      )}
    </div>
  );
}