import React, { useState, useEffect } from 'react';
import { supabaseFetch } from '../lib/supabaseAdmin';
import { useAdminAuth } from '../context/AdminAuthContext';

// ✅ Composant intégré pour le changement de mode
function ModeSwitcher({ admin }) {
  const [currentMode, setCurrentMode] = useState('COURSIER');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const isSuperAdmin = admin?.role === 'super_admin';

  useEffect(() => {
    const fetchMode = async () => {
      try {
        const data = await supabaseFetch('parametres?cle=eq.mode_approvisionnement');
        if (data && data.length > 0) setCurrentMode(data[0].valeur);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchMode();
  }, []);

  const handleSwitch = async (newMode) => {
    if (!isSuperAdmin) {
      alert("⛔ Seul le Super-Admin peut modifier ce paramètre.");
      return;
    }
    if (newMode === currentMode) return;

    if (!window.confirm(`Passer en mode ${newMode} ?`)) return;

    setUpdating(true);
    try {
      await supabaseFetch(`parametres?cle=eq.mode_approvisionnement`, {
        method: 'PATCH',
        headers: { 'Prefer': 'return=minimal' },
        body: JSON.stringify({ valeur: newMode, updated_at: new Date().toISOString() })
      });
      setCurrentMode(newMode);
      alert(`✅ Mode changé : ${newMode}`);
    } catch (err) {
      console.error("Erreur Supabase:", err);
      alert(`❌ Erreur : ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="text-sm text-gray-500">Chargement du mode...</div>;

  return (
    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-gray-800">⚙️ Mode d'approvisionnement</h3>
          <p className="text-xs text-gray-500 mt-1">Détermine comment les commandes sont préparées.</p>
        </div>

        <div className="flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => handleSwitch('COURSIER')}
            disabled={updating || currentMode === 'COURSIER'}
            className={`px-4 py-2 rounded-md text-sm font-bold transition ${
              currentMode === 'COURSIER' ? 'bg-white text-[#2196F3] shadow' : 'text-gray-500'
            }`}
          >
            🏃 Coursier
          </button>
          <button
            onClick={() => handleSwitch('ENTREPOT')}
            disabled={updating || currentMode === 'ENTREPOT'}
            className={`px-4 py-2 rounded-md text-sm font-bold transition ${
              currentMode === 'ENTREPOT' ? 'bg-white text-[#FF8C42] shadow' : 'text-gray-500'
            }`}
          >
            🏪 Entrepôt
          </button>
        </div>
      </div>
      {!isSuperAdmin && <p className="text-xs text-red-500 mt-2 font-semibold">🔒 Lecture seule (Super-Admin requis)</p>}
    </div>
  );
}

export default function Dashboard() {
  const { admin } = useAdminAuth();
  const [stats, setStats] = useState({
    chiffreAffaires: 0,
    totalCommandes: 0,
    commandesEnCours: 0,
    totalClients: 0,
    totalCoursiers: 0,
    totalLivreurs: 0,
    totalProduits: 0,
  });
  const [recentCommandes, setRecentCommandes] = useState([]);
  const [loading, setLoading] = useState(true);

  // ============ CHARGEMENT DES STATS (ROBUSTE) ============
  const loadStats = async () => {
    try {
      setLoading(true);

      // 1. Commandes (pour CA, total, en cours)
      const commandes = await supabaseFetch('commandes?select=total,status&order=created_at.desc');
      console.log('📦 commandes reçues:', commandes?.length);
      const totalCommandes = commandes?.length || 0;
      const chiffreAffaires = commandes
        ?.filter(c => c.status === 'livré')
        .reduce((sum, c) => sum + (Number(c.total) || 0), 0) || 0;
      const commandesEnCours = commandes
        ?.filter(c => ['en_attente', 'confirmee', 'en_cours', 'en_livraison'].includes(c.status))
        .length || 0;

      // 2. Dernières commandes
      const recent = await supabaseFetch('commandes?select=id,reference,adresse,total,status,created_at&order=created_at.desc&limit=5');
      setRecentCommandes(recent || []);

      // 3. Coursiers / Livreurs / Produits (avec fallback si erreur)
      let coursiers = [], livreurs = [], produits = [];
      try {
        coursiers = await supabaseFetch('coursiers?select=id&status=eq.actif') || [];
      } catch (e) { console.warn('coursiers err:', e); }
      try {
        livreurs = await supabaseFetch('livreurs?select=id&status=eq.actif') || [];
      } catch (e) { console.warn('livreurs err:', e); }
      try {
        produits = await supabaseFetch('produits?select=id') || [];
      } catch (e) { console.warn('produits err:', e); }

      // 4. Clients : on n'utilise PAS auth/users (API Admin, pas REST)
      const clients = [];

      setStats({
        chiffreAffaires,
        totalCommandes,
        commandesEnCours,
        totalClients: clients.length,
        totalCoursiers: coursiers.length,
        totalLivreurs: livreurs.length,
        totalProduits: produits.length,
      });
    } catch (err) {
      console.error('Erreur stats:', err);
    } finally {
      setLoading(false);
    }
  };

  // ============ CHARGEMENT INITIAL + AUTO-REFRESH 30s ============
  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status) => {
    const map = {
      en_attente: { label: '⏳', color: 'bg-orange-100 text-orange-700' },
      confirmee: { label: '✅', color: 'bg-blue-100 text-blue-700' },
      en_cours: { label: '🛒', color: 'bg-orange-100 text-orange-700' },
      en_livraison: { label: '🛵', color: 'bg-purple-100 text-purple-700' },
      livré: { label: '📦', color: 'bg-green-100 text-green-700' },
      annulé: { label: '❌', color: 'bg-red-100 text-red-700' },
    };
    return map[status] || map.en_attente;
  };

  const formatDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
  });

  if (loading) return <div className="text-center p-10 text-gray-500">⏳ Chargement...</div>;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">👋 Bonjour, {admin?.nom}</h1>
        <p className="text-gray-600 mt-1">Voici l'état de HOULOU aujourd'hui.</p>
      </div>

      <ModeSwitcher admin={admin} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon="💰" label="Chiffre d'Affaires" value={`${stats.chiffreAffaires.toLocaleString()} F`} color="bg-green-50 text-green-700" />
        <StatCard icon="📋" label="Commandes" value={stats.totalCommandes} subtitle={`${stats.commandesEnCours} en cours`} color="bg-blue-50 text-blue-700" />
        <StatCard icon="📦" label="Produits" value={stats.totalProduits} color="bg-purple-50 text-purple-700" />
        <StatCard icon="🏃" label="Équipe" value={`${stats.totalCoursiers + stats.totalLivreurs}`} subtitle={`${stats.totalCoursiers} coursiers · ${stats.totalLivreurs} livreurs`} color="bg-orange-50 text-orange-700" />
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-800">📋 Dernières commandes</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[600px]">
            <thead className="bg-gray-50 text-gray-600 text-sm">
              <tr>
                <th className="p-4 font-semibold">N°</th>
                <th className="p-4 font-semibold">Date</th>
                <th className="p-4 font-semibold">Adresse</th>
                <th className="p-4 font-semibold">Total</th>
                <th className="p-4 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {recentCommandes.map((cmd) => {
                const badge = getStatusBadge(cmd.status);
                return (
                  <tr key={cmd.id} className="hover:bg-gray-50 transition">
                    <td className="p-4 font-mono text-sm font-semibold text-gray-700">{cmd.reference || `#${cmd.id}`}</td>
                    <td className="p-4 text-sm text-gray-600">{formatDate(cmd.created_at)}</td>
                    <td className="p-4 text-sm text-gray-800">📍 {cmd.adresse}</td>
                    <td className="p-4 font-bold text-[#2E7D32]">{cmd.total?.toLocaleString()} F</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${badge.color}`}>{badge.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, subtitle, color }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <div className={`inline-flex items-center justify-center w-12 h-12 rounded-lg ${color} mb-3`}>
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="text-gray-500 text-sm">{label}</p>
      <p className="text-2xl font-bold text-gray-800 mt-1">{value}</p>
      {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
    </div>
  );
}